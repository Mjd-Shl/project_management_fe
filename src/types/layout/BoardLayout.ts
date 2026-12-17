import type { MyTasksProjectData } from "../services/tasks/myTasks";
import type { ReactNode } from "react";
import type { BoardData } from "../shared/board";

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
