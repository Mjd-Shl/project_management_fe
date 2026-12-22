import { z } from "zod";
import { TASK_DUE_FILTERS, TASK_ORDERS, TASK_SORT_FIELDS } from "../../types/tasks";
import { taskPrioritySchema } from "./taskSchema";

export const taskSortSchema = z.enum(TASK_SORT_FIELDS).catch("title");
export const taskOrderSchema = z.enum(TASK_ORDERS).catch("asc");

export const taskDueFilterSchema = z.enum(TASK_DUE_FILTERS);
const taskFiltersSchema = z.object({
  assignee: z.string().catch(""),
  label: z.string().catch(""),
  priority: taskPrioritySchema.or(z.literal("")).catch(""),
  due: taskDueFilterSchema.or(z.literal("")).catch(""),
  q: z.string().catch(""),
});

export const taskTableQuerySchema = taskFiltersSchema.extend({
  sort: taskSortSchema,
  order: taskOrderSchema,
});
export const taskFilterKeys = taskFiltersSchema.keyof().options;
export const taskQueryKeys = taskTableQuerySchema.keyof().options;

export function validMonth(value: string | null): value is string {
  return value !== null && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function taskReturnPath(requested: unknown, projectId: string, workspaceId?: string) {
  const base = `/projects/${encodeURIComponent(projectId)}`;
  const boardPath = `${base}/board`;
  const paths = [boardPath, `${base}/tasks`, `${base}/calendar`];
  if (workspaceId !== undefined) paths.push(`/w/${encodeURIComponent(workspaceId)}`);
  if (typeof requested !== "string") return boardPath;
  return paths.some(path =>
    requested === path || requested.startsWith(path + "?") || requested.startsWith(path + "#"),
  ) ? requested : boardPath;
}
