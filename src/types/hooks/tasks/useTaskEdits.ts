import type { useBoard } from "../../../hooks/board/useBoard";
import type { BoardTask } from "../../shared/board";

export type TaskBoard = ReturnType<typeof useBoard>;

export type TaskEditsState = {
  saving: Record<string, boolean>;
  errors: Record<string, string>;
  saved: Record<string, boolean>;
  drafts: Partial<BoardTask>;
};
