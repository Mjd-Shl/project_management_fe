import { boardToday } from "../../services/tasks/taskDates";
import { api } from "..";
import type { Task } from "../../types/api/apiTypes";
import type { BoardColumn, BoardData, BoardTask } from "../../types/board";
import type { TaskTableQuery } from "../../types/tasks";

import { columnSchema } from "../../schemas/board/columnSchema";
import { boardTaskMetadataSchema, taskTitleSchema, validBoardDate } from "../../schemas/tasks/taskSchema";

// TL-116 will supply the full task contract. Keep the card adapter here until
// those endpoints merge; absent optional metadata has explicit safe defaults.
export function boardTask(
  task: Task,
  key: string,
): BoardTask {
  const metadata = boardTaskMetadataSchema.parse(task);
  return {
    ...task,
    ...metadata,
    reference: metadata.reference ?? `${key}-${task.id.match(/\d+$/)?.[0] ?? "…"}`,
    assigneeIds: metadata.assigneeIds ?? (task.assigneeId ? [task.assigneeId] : []),
  };
}
export async function loadBoardTasks(
  projectId: string,
  key: string,
  taskQuery?: TaskTableQuery,
  signal?: AbortSignal,
): Promise<BoardTask[]> {
  const rows: BoardTask[] = [];
  for (let page = 1; ; page++) {
    const tableQuery = taskQuery
      ? {
          ...(taskQuery.assignee ? { assignee: taskQuery.assignee } : {}),
          ...(taskQuery.label ? { label: taskQuery.label } : {}),
          ...(taskQuery.priority ? { priority: taskQuery.priority } : {}),
          ...(taskQuery.due ? { due: taskQuery.due } : {}),
          ...(taskQuery.q ? { q: taskQuery.q } : {}),
          sort: taskQuery.sort,
          order: taskQuery.order,
        }
      : {};
    const result = await api.request(
      "/api/v1/projects/{projectId}/tasks",
      "get",
      {
        params: { projectId },
        query: { page, perPage: 100, ...tableQuery },
        signal,
      },
    );
    rows.push(...result.data.map((task) => boardTask(task, key)));
    if (page >= result.meta.totalPages) return rows;
  }
}
export async function loadWorkspaceProjects(
  workspaceId: string,
  signal?: AbortSignal,
) {
  const projects: BoardData["projects"] = [];
  let canEdit: boolean;
  for (let page = 1; ; page++) {
    const result = await api.request(
      "/api/v1/workspaces/{workspaceId}/projects",
      "get",
      { params: { workspaceId }, query: { page, perPage: 100 }, signal },
    );
    projects.push(...result.data);
    canEdit = result.meta.permissions.canEdit;
    if (page >= result.meta.totalPages) return { projects, canEdit };
  }
}
export async function loadBoardColumns(
  projectId: string,
  signal?: AbortSignal,
): Promise<BoardColumn[]> {
  const rows: BoardColumn[] = [];
  for (let page = 1; ; page++) {
    const result = await api.request(
      "/api/v1/projects/{projectId}/columns",
      "get",
      { params: { projectId }, query: { page, perPage: 100 }, signal },
    );
    rows.push(...result.data);
    if (page >= result.meta.totalPages)
      return rows.sort((a, b) => a.position - b.position);
  }
}
export async function loadBoard(
  projectId: string,
  signal?: AbortSignal,
  taskQuery?: TaskTableQuery,
): Promise<BoardData> {
  const project = (
    await api.request("/api/v1/projects/{projectId}", "get", {
      params: { projectId },
      signal,
    })
  ).data;
  const workspaceId = project.workspaceId;
  const [{ projects, canEdit }, workspace, columns, tasks] = await Promise.all([
    loadWorkspaceProjects(workspaceId, signal),
    api.request("/api/v1/workspaces/{workspaceId}", "get", {
      params: { workspaceId },
      signal,
    }),
    loadBoardColumns(projectId, signal),
    loadBoardTasks(projectId, project.key, taskQuery, signal),
  ]);
  return {
    project,
    projects,
    workspace: workspace.data,
    columns,
    tasks,
    canEdit: !!canEdit && !project.archived,
  };
}
export async function createBoardTask(
  projectId: string,
  columnId: string,
  title: string,
  key: string,
) {
  const result = await api.request(
    "/api/v1/projects/{projectId}/tasks",
    "post",
    {
      params: { projectId },
      body: {
        title: taskTitleSchema.parse(title),
        columnId,
        description: "",
        assigneeId: null,
        dueDate: null,
      },
    },
  );
  return boardTask(result.data, key);
}
export const createBoardColumn = async (
  projectId: string,
  name: string,
  position: number,
) =>
  (
    await api.request("/api/v1/projects/{projectId}/columns", "post", {
      params: { projectId },
      body: { ...columnSchema.parse({ name }), position, isDone: false },
    })
  ).data;
export const renameBoardColumn = async (column: BoardColumn, name: string) =>
  (
    await api.request("/api/v1/columns/{columnId}", "patch", {
      params: { columnId: column.id },
      body: {
        ...columnSchema.parse({ name }),
        position: column.position,
        isDone: column.isDone,
      },
    })
  ).data;
export const deleteBoardColumn = (columnId: string) =>
  api.request("/api/v1/columns/{columnId}", "delete", { params: { columnId } });
export const moveBoardTask = (
  taskId: string,
  columnId: string,
  beforeId: string | null = null,
  afterId: string | null = null,
) =>
  api.request("/api/v1/tasks/{taskId}/move", "post", {
    params: { taskId },
    body: { columnId, beforeId, afterId },
  });
export const orderBoardColumns = (projectId: string, columnIds: string[]) =>
  api.request("/api/v1/projects/{projectId}/columns/order", "patch", {
    params: { projectId },
    body: { columnIds },
  });
export { boardToday };

export function dueState(
  task: BoardTask,
  column: BoardColumn,
  today = boardToday(),
) {
  return !validBoardDate(task.dueDate) || column.isDone
    ? "neutral"
    : task.dueDate < today
      ? "overdue"
      : task.dueDate === today
        ? "today"
        : "neutral";
}
