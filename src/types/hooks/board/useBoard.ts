import type { BoardData } from "../../shared/board";

export type State = {
  owner: string;
  data: BoardData | null;
  loading: boolean;
  error: string;
  pendingTasks: string[];
  columnBusy: boolean;
  detailSaving: Record<string, string[]>;
};
