import type { z } from "zod";
import type { columnSchema } from "../schemas/board/columnSchema";
import type { Project, Task, Workspace } from "./api/apiTypes";
import type { useBoard } from "../hooks/board/useBoard";
import type { components } from "./api/schema";
import type { MyTasksProjectData } from "./myTasks";
import type { ChecklistItem, TaskPriority } from "./tasks";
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

export type QuickForm = UseFormReturn<QuickTaskFormValues>;

export type QuickTaskFormValues = { titles: Record<string, string> };

export type ColumnFormValues = z.infer<typeof columnSchema>;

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
  editColumn: (column: ColumnEditTarget) => void;
  addTask: (columnId: string) => Promise<void>;
  onDelete: (column: BoardColumn) => void;
};

export type ColumnEditTarget = BoardColumn | "new";

export type ColumnDialogProps = {
  editing: ColumnEditTarget | null;
  dialogProject: string;
  projectId: string;
  data: BoardData;
  board: BoardState;
  setEditing: (value: ColumnEditTarget | null) => void;
  columnForm: UseFormReturn<ColumnFormValues>;
  saveColumn: (values: ColumnFormValues) => Promise<void>;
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
export type BoardTask = Task & {
  reference: string
  priority: TaskPriority
  labels: string[]
  assigneeIds: string[]
  checklist: ChecklistItem[]
}
export type BoardTaskChanges = Partial<BoardTask>;

export type BoardData = {
  project: Project
  projects: Project[]
  workspace: Workspace
  columns: BoardColumn[]
  tasks: BoardTask[]
  canEdit: boolean
}
