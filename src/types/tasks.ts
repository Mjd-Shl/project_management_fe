import type { useBoard } from "../hooks/board/useBoard";
import type { useTaskEdits } from "../hooks/tasks/useTaskEdits";
import type { components } from "./api/schema";
import type { BoardColumn, BoardTask } from "./board";
import type { TaskPriority, TaskStatus } from "./ui";

export type TaskPatch = components["schemas"]["TaskPatchInput"];

export type WorkspaceLabel = components["schemas"]["WorkspaceLabel"];

export type TaskBoard = ReturnType<typeof useBoard>;

export type TaskEditsState = {
  saving: Record<string, boolean>;
  errors: Record<string, string>;
  saved: Record<string, boolean>;
  drafts: Partial<BoardTask>;
};

export type Edits = ReturnType<typeof useTaskEdits>;

export type TaskReturnLocationState = { taskReturnTo?: unknown };

export type FieldStatusProps = {
  name: string;
  edits: Edits;
  error?: string;
};

export type TaskEditorProps = {
  board: TaskBoard;
  task: BoardTask;
  onArchived: () => void;
};

export type ChecklistItemFormValues = { text: string };

export type TaskRowProps = {
  task: BoardTask;
  columns: BoardColumn[];
  members: { id: string; name: string; avatarUrl: string | null }[];
  onOpen: () => void;
};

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
