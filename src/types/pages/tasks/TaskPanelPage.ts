import type { useTaskEdits } from "../../../hooks/tasks/useTaskEdits";
import type { BoardTask } from "../../shared/board";
import type { TaskBoard } from "../../hooks/tasks/useTaskEdits";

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
