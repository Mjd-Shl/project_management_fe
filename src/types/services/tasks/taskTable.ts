import type { TaskPriority, TaskStatus } from "../../components/ui/Badge";

export type TaskSort = "title" | "status" | "assignee" | "priority" | "dueDate";

export type TaskOrder = "asc" | "desc";

export type TaskTableQuery = {
  assignee: string;
  label: string;
  priority: TaskPriority | "";
  due: "" | "overdue" | "this-week" | "no-date";
  q: string;
  sort: TaskSort;
  order: TaskOrder;
};

export type TaskStatusDisplay = {
  label: string;
  variant: TaskStatus;
};
