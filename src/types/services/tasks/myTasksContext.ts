import type { MyTasksData, MyTasksProjectData } from "./myTasks";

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
