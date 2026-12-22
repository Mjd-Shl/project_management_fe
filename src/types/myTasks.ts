import type { Project, Workspace, WorkspaceMember } from "./api/apiTypes";
import type { BoardTask } from "./board";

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

export type MyTask = {
  task: BoardTask;
  project: Project;
  doneColumnId: string | null;
  canComplete: boolean;
};

export type MyTasksData = {
  user: WorkspaceMember;
  workspace: Workspace;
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

export type MyTasksStates = Record<string, MyTasksState>;

export type MyTasksContextValue = {
  states: MyTasksStates;
  load: (workspaceId: string, force?: boolean, projectData?: MyTasksProjectData) => Promise<void>;
  completeTask: (workspaceId: string, taskId: string) => Promise<void>;
};

export type MyTasksRequest = {
  controller: AbortController;
  promise: Promise<void>;
};

export type TaskChangeEventDetail = { workspaceId?: string };
export type TaskChangeEvent = CustomEvent<TaskChangeEventDetail | undefined>;
