import type { BoardColumn } from "../../types/shared/board";
import type { TaskSort, TaskStatusDisplay, TaskTableQuery } from "../../types/services/tasks/taskTable";
import type { TaskPriority } from "../../types/components/ui/Badge";

export const TASKS_CHANGED_EVENT = "tasks:changed";

const sortFields: TaskSort[] = [
  "title",
  "status",
  "assignee",
  "priority",
  "dueDate",
];
export const taskPriorities: TaskPriority[] = [
  "LOWEST",
  "LOW",
  "MEDIUM",
  "HIGH",
  "HIGHEST",
];

export function readTaskTableQuery(params: URLSearchParams): TaskTableQuery {
  const sort = params.get("sort");
  const order = params.get("order");
  const due = params.get("due");
  const priority = params.get("priority");
  return {
    assignee: params.get("assignee") ?? "",
    label: params.get("label") ?? "",
    priority:
      priority && taskPriorities.includes(priority as TaskPriority)
        ? (priority as TaskPriority)
        : "",
    due:
      due === "overdue" || due === "this-week" || due === "no-date" ? due : "",
    q: params.get("q") ?? "",
    sort: sort && sortFields.includes(sort as TaskSort) ? (sort as TaskSort) : "title",
    order: order === "desc" ? "desc" : "asc",
  };
}

export function taskDetailsPath(projectId: string, reference: string) {
  return `/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(reference)}`;
}

export function notifyTaskDataChanged(workspaceId?: string) {
  window.dispatchEvent(
    new CustomEvent(TASKS_CHANGED_EVENT, {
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
