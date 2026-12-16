import type { BoardColumn, BoardTask } from "../../shared/board";

export type TaskRowProps = {
  task: BoardTask;
  columns: BoardColumn[];
  members: { id: string; name: string; avatarUrl: string | null }[];
  onOpen: () => void;
};
