import { SEARCH_QUERY_MAX_LENGTH, searchQuerySchema } from "../../../schemas/search/globalSearchSchema";
import { db } from "../db";
import { endpoint, ok, refuse, hasProjectMember, requireWorkspace } from "../helpers";

const SEARCH_RESULT_LIMIT = 10;

export const searchHandlers = [
  endpoint(
    "get",
    "/api/v1/workspaces/{workspaceId}/search",
    ({ params, request }) => {
      requireWorkspace(String(params.workspaceId));
      const parsed = searchQuerySchema.safeParse(
        new URL(request.url).searchParams.get("q"),
      );
      if (!parsed.success)
        refuse(400, "VALIDATION", `Enter a search of 1 to ${SEARCH_QUERY_MAX_LENGTH} characters.`);
      const query = parsed.data.toLocaleLowerCase();
      const visible = db.projects.filter(
        (project) =>
          project.workspaceId === String(params.workspaceId) &&
          !project.archived &&
          hasProjectMember(project, db.session.userId),
      );
      const projectsById = new Map(
        visible.map((project) => [project.id, project]),
      );
      const projects = visible
        .filter((project) =>
          `${project.name} ${project.key}`.toLocaleLowerCase().includes(query),
        )
        .slice(0, SEARCH_RESULT_LIMIT)
        .map(({ id, name, key }) => ({ id, name, key }));
      const tasks = db.tasks
        .filter(
          (task) =>
            !task.archived &&
            projectsById.has(task.projectId) &&
            `${task.title} ${task.reference}`
              .toLocaleLowerCase()
              .includes(query),
        )
        .slice(0, SEARCH_RESULT_LIMIT)
        .map((task) => ({
          id: task.id,
          title: task.title,
          reference: task.reference,
          projectId: task.projectId,
          projectName: projectsById.get(task.projectId)!.name,
        }));
      return ok({ projects, tasks });
    },
  ),
];
