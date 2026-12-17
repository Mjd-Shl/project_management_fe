import type { components } from "../schema";
import type { BoardColumn, BoardTask } from "../../shared/board";

export type Project = components["schemas"]["Project"];

export type WorkspaceDashboardTask = {
  task: BoardTask;
  project: Project;
  column: BoardColumn;
};

export type WorkspaceBudgetSummary = {
  project: Project;
  budget: components["schemas"]["Budget"];
  approved: number;
  pendingCount: number;
};
