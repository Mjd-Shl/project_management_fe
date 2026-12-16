import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { useBoard } from "../../../hooks/board/useBoard";
import type { BoardColumn, BoardData, BoardTask } from "../../shared/board";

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
