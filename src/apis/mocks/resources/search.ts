import { db } from "../db";
import { endpoint, ok, refuse, requireWorkspace } from "../helpers";
import { searchQuerySchema } from "../../../services/globalSearchApi";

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
        refuse(400, "VALIDATION", "Enter a search of 1 to 100 characters.");
      const query = parsed.data.toLocaleLowerCase();
      const visible = db.projects.filter(
        (project) =>
          project.workspaceId === String(params.workspaceId) &&
          !project.archived &&
          project.members.some((member) => member.id === db.session.userId),
      );
      const projectsById = new Map(
        visible.map((project) => [project.id, project]),
      );
      const projects = visible
        .filter((project) =>
          `${project.name} ${project.key}`.toLocaleLowerCase().includes(query),
        )
        .slice(0, 10)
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
        .slice(0, 10)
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
