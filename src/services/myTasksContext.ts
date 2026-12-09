import { createContext, useContext, useEffect } from "react";
import type { MyTasksData } from "./myTasks";

export type MyTasksState = {
  data: MyTasksData | null;
  loading: boolean;
  error: string;
  pendingTaskIds: Set<string>;
};

export type MyTasksContextValue = MyTasksState & {
  overdueAndTodayCount: number;
  load: (force?: boolean) => Promise<void>;
  completeTask: (taskId: string) => Promise<void>;
};

export const initialMyTasksState: MyTasksState = {
  data: null,
  loading: true,
  error: "",
  pendingTaskIds: new Set(),
};

const emptyContext: MyTasksContextValue = {
  ...initialMyTasksState,
  overdueAndTodayCount: 0,
  load: async () => {},
  completeTask: async () => {
    throw new Error("My Tasks is not available outside its provider.");
  },
};

export const MyTasksContext =
  createContext<MyTasksContextValue | null>(null);

export function useMyTasks() {
  const context = useContext(MyTasksContext);
  const load = context?.load;
  useEffect(() => {
    if (load) void load();
  }, [load]);
  return context ?? emptyContext;
}
