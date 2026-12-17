import type { components } from "./api/schema";
import type { BoardTask } from "./board";
import type { ReactNode } from "react";

export type TaskRowProps = {
  item: MyTask;
  pending: boolean;
  onComplete: () => void;
};

export type TaskGroupProps = {
  title: string;
  items: MyTask[];
  pendingTaskIds: Set<string>;
  onComplete: (taskId: string) => void;
};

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

export type MyTasksState = {
  data: MyTasksData | null;
  loading: boolean;
  error: string;
  pendingTaskIds: Set<string>;
};

export type MyTasksContextValue = {
  states: Record<string, MyTasksState>;
  load: (workspaceId: string, force?: boolean, projectData?: MyTasksProjectData) => Promise<void>;
  completeTask: (workspaceId: string, taskId: string) => Promise<void>;
};

export type Request = {
  controller: AbortController;
  promise: Promise<void>;
};

export type MyTasksProviderProps = { children: ReactNode };

export type TaskChangeEventDetail = { workspaceId?: string };
