import { api } from "..";
import { isAssignedTo, sortMyTasks } from "../../services/tasks/myTasks";
import type { MyTasksData, MyTasksProjectData } from "../../types/services/tasks/myTasks";
import type { TaskTableQuery } from "../../types/services/tasks/taskTable";
import { loadBoardColumns, loadBoardTasks, loadWorkspaceProjects } from "../board/boardApi";

import { taskStatus } from "../../services/tasks/taskTable";

const assignedTasksQuery: TaskTableQuery = {
  assignee: "",
  label: "",
  priority: "",
  due: "",
  q: "",
  sort: "dueDate",
  order: "asc",
};

export async function loadMyTasks(
  workspaceId: string,
  signal?: AbortSignal,
  projectData?: MyTasksProjectData,
): Promise<MyTasksData> {
  const [userResult, projectResult, workspaceResult] = await Promise.all([
    api.request("/api/v1/me", "get", { signal }),
    projectData ?? loadWorkspaceProjects(workspaceId, signal),
    api.request("/api/v1/workspaces/{workspaceId}", "get", {
      params: { workspaceId },
      signal,
    }),
  ]);
  const query = { ...assignedTasksQuery, assignee: userResult.data.id };
  const tasksByProject = await Promise.all(
    projectResult.projects
      .filter((project) => !project.archived)
      .map(async (project) => {
        const tasks = (
          await loadBoardTasks(project.id, project.key, query, signal)
        ).filter((task) => isAssignedTo(task, userResult.data.id));
        if (tasks.length === 0) return [];

        const columns = await loadBoardColumns(project.id, signal);
        const doneColumn = columns.find(
          (column) => taskStatus(column).variant === "done",
        );
        return tasks
          .filter(
            (task) =>
              taskStatus(columns.find((column) => column.id === task.columnId))
                .variant !== "done",
          )
          .map((task) => ({
            task,
            project,
            doneColumnId: doneColumn?.id ?? null,
            canComplete:
              projectResult.canEdit && !project.archived && !!doneColumn,
          }));
      }),
  );
  return {
    user: userResult.data,
    workspace: workspaceResult.data,
    projects: projectResult.projects,
    tasks: sortMyTasks(tasksByProject.flat()),
  };
}
