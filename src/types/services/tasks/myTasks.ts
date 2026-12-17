import type { components } from "../../api/schema";
import type { BoardTask } from "../../shared/board";

export type Project = components["schemas"]["Project"];

export type MyTask = {
  task: BoardTask;
  project: Project;
  doneColumnId: string | null;
  canComplete: boolean;
};

export type MyTasksData = {
  user: components["schemas"]["Member"];
  workspace: components["schemas"]["Workspace"];
  projects: Project[];
  tasks: MyTask[];
};

export type MyTaskGroups = {
  overdue: MyTask[];
  today: MyTask[];
  upcoming: MyTask[];
};

export type MyTasksProjectData = { projects: Project[]; canEdit: boolean };
