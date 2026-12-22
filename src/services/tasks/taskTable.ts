import type { BoardColumn } from "../../types/board";
import type { TaskChangeEvent } from "../../types/myTasks";
import type { TaskStatusDisplay, TaskTableQuery } from "../../types/tasks";
import { taskQueryKeys, taskTableQuerySchema } from "../../schemas/tasks/taskQuerySchema";

export const TASKS_CHANGED_EVENT = "tasks:changed";

export function readTaskTableQuery(params: URLSearchParams): TaskTableQuery {
  return taskTableQuerySchema.parse(
    Object.fromEntries(taskQueryKeys.map(key => [key, params.get(key)])),
  );
}

export function taskDetailsPath(projectId: string, reference: string) {
  return `/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(reference)}`;
}

export function notifyTaskDataChanged(workspaceId?: string) {
  window.dispatchEvent(
    new CustomEvent<TaskChangeEvent["detail"]>(TASKS_CHANGED_EVENT, {
      detail: workspaceId ? { workspaceId } : undefined,
    }),
  );
}

export function taskStatus(column: BoardColumn | undefined): TaskStatusDisplay {
  if (!column) return { label: "Unknown", variant: "todo" };
  const status = column.name.toLowerCase();
  if (column.isDone || status === "done" || status === "complete")
    return { label: column.name, variant: "done" };
  if (status.includes("review")) return { label: column.name, variant: "in-review" };
  if (
    status.includes("progress") ||
    status.includes("doing") ||
    status.includes("active")
  )
    return { label: column.name, variant: "in-progress" };
  return { label: column.name, variant: "todo" };
}
