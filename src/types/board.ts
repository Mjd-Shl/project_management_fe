import type { useBoard } from "../hooks/board/useBoard";
import type { components } from "./api/schema";
import type { MyTasksProjectData } from "./myTasks";
import type { TaskPriority } from "./ui";
import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";

export type State = {
  owner: string;
  data: BoardData | null;
  loading: boolean;
  error: string;
  pendingTasks: string[];
  columnBusy: boolean;
  detailSaving: Record<string, string[]>;
};

export type BoardDragOverlay = {
  id: string;
  kind: "task" | "column";
  projectId: string;
  width: number;
  height: number;
};

export type ColumnDragTarget = {
  id: string;
  projectId: string;
};

export type ProjectShellData = Pick<
  BoardData,
  "project" | "projects" | "workspace" | "canEdit"
>;

export type WorkspaceShellData = Pick<BoardData, "projects" | "workspace">;

export type BoardLayoutProps = {
  data: ProjectShellData | WorkspaceShellData | null;
  children: ReactNode;
  view?: "Board" | "List" | "Calendar" | "Expenses" | "My Tasks" | "Dashboard";
  myTasksProjects?: MyTasksProjectData;
  myTasksProjectsFailed?: boolean;
};

export type BoardState = ReturnType<typeof useBoard>;

export type QuickForm = UseFormReturn<{ titles: Record<string, string> }>;

export type QuickTaskFormValues = { titles: Record<string, string> };

export type ColumnFormValues = { name: string };

export type ColumnNameValues = { name: string };

export type TaskCardContentProps = {
  overlay?: boolean;
  handle?: ReactNode;
  task: BoardTask;
  column: BoardColumn;
  data: BoardData;
  board: BoardState;
};

export type TaskCardProps = {
  task: BoardTask;
  column: BoardColumn;
  data: BoardData;
  board: BoardState;
};

export type ColumnProps = {
  column: BoardColumn;
  index: number;
  data: BoardData;
  board: BoardState;
  quick: QuickForm;
  editColumn: (column: BoardColumn | "new") => void;
  addTask: (columnId: string) => Promise<void>;
  onDelete: (column: BoardColumn) => void;
};

export type ColumnDialogProps = {
  editing: BoardColumn | "new" | null;
  dialogProject: string;
  projectId: string;
  data: BoardData;
  board: BoardState;
  setEditing: (value: BoardColumn | "new" | null) => void;
  columnForm: UseFormReturn<{ name: string }>;
  saveColumn: (values: { name: string }) => Promise<void>;
};

export type DeleteColumnDialogProps = {
  deleting: BoardColumn | null;
  dialogProject: string;
  projectId: string;
  data: BoardData;
  board: BoardState;
  setDeleting: (value: BoardColumn | null) => void;
  destination: string;
  setDestination: (value: string) => void;
  deleteError: string;
  setDeleteError: (value: string) => void;
};

export type CalendarTaskProps = {
  task: BoardTask;
  onOpen: () => void;
};

export type BoardColumn = components['schemas']['Column']
export type BoardTask = components['schemas']['Task'] & {
  reference: string
  priority: TaskPriority
  labels: string[]
  assigneeIds: string[]
  checklist: { id: string; text: string; done: boolean }[]
}
export type BoardData = {
  project: components['schemas']['Project']
  projects: components['schemas']['Project'][]
  workspace: components['schemas']['Workspace']
  columns: BoardColumn[]
  tasks: BoardTask[]
  canEdit: boolean
}
