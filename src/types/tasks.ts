import type { taskTableQuerySchema } from "../schemas/tasks/taskQuerySchema";
import type { z } from "zod";
import type { checklistFormSchema } from "../schemas/tasks/checklistSchema";
import type { descriptionEditSchema, titleEditSchema } from "../schemas/tasks/taskSchema";
import type { WorkspaceMember } from "./api/apiTypes";
import type { useTaskEdits } from "../hooks/tasks/useTaskEdits";
import type { components } from "./api/schema";
import type { BoardColumn, BoardState, BoardTask, BoardTaskChanges } from "./board";
import type { TaskStatus } from "./ui";

export const TASK_PRIORITIES = ["LOWEST", "LOW", "MEDIUM", "HIGH", "HIGHEST"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export type TaskPatch = components["schemas"]["TaskPatchInput"];

export type TaskEditField = keyof TaskPatch;

export type WorkspaceLabel = components["schemas"]["WorkspaceLabel"];

export type ChecklistItem = components["schemas"]["ChecklistItem"];

export type TaskEditsState = {
  saving: Record<string, boolean>;
  errors: Record<string, string>;
  saved: Record<string, boolean>;
  drafts: BoardTaskChanges;
};

export type Edits = ReturnType<typeof useTaskEdits>;

export type TaskReturnLocationState = { taskReturnTo?: unknown };

export type FieldStatusProps = {
  name: TaskEditField;
  edits: Edits;
  error?: string;
};

export type TaskEditorProps = {
  board: BoardState;
  task: BoardTask;
  onArchived: () => void;
};

export type ChecklistItemFormValues = z.infer<typeof checklistFormSchema>;
export type TitleEditValues = z.infer<typeof titleEditSchema>;
export type DescriptionEditValues = z.infer<typeof descriptionEditSchema>;

export type TaskRowProps = {
  task: BoardTask;
  columns: BoardColumn[];
  members: WorkspaceMember[];
  onOpen: () => void;
};

export const TASK_SORT_FIELDS = ["title", "status", "assignee", "priority", "dueDate"] as const;
export type TaskSort = (typeof TASK_SORT_FIELDS)[number];

export const TASK_ORDERS = ["asc", "desc"] as const;
export type TaskOrder = (typeof TASK_ORDERS)[number];

export const TASK_DUE_FILTERS = ["overdue", "this-week", "no-date"] as const;
export type TaskDueFilter = (typeof TASK_DUE_FILTERS)[number];

export type TaskTableQuery = z.infer<typeof taskTableQuerySchema>;

export type TaskStatusDisplay = {
  label: string;
  variant: TaskStatus;
};
