import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
} from "react";
import { countOverdueAndToday } from "./myTasks";
import type { MyTasksData } from "./myTasks";

export type MyTasksState = {
  data: MyTasksData | null;
  loading: boolean;
  error: string;
  pendingTaskIds: Set<string>;
};

export type MyTasksContextValue = {
  states: Record<string, MyTasksState>;
  load: (workspaceId: string, force?: boolean) => Promise<void>;
  completeTask: (workspaceId: string, taskId: string) => Promise<void>;
};

export const initialMyTasksState: MyTasksState = {
  data: null,
  loading: true,
  error: "",
  pendingTaskIds: new Set(),
};

const emptyContext: MyTasksContextValue = {
  states: {},
  load: async () => {},
  completeTask: async () => {
    throw new Error("My Tasks is not available outside its provider.");
  },
};

export const MyTasksContext = createContext<MyTasksContextValue>(emptyContext);

export function useMyTasks(workspaceId?: string) {
  const { states, load: loadWorkspace, completeTask: completeWorkspaceTask } =
    useContext(MyTasksContext);
  const load = useCallback(
    (force = false) =>
      workspaceId ? loadWorkspace(workspaceId, force) : Promise.resolve(),
    [loadWorkspace, workspaceId],
  );
  const completeTask = useCallback(
    (taskId: string) => {
      if (!workspaceId)
        return Promise.reject(
          new Error("My Tasks is not available without a workspace."),
        );
      return completeWorkspaceTask(workspaceId, taskId);
    },
    [completeWorkspaceTask, workspaceId],
  );
  useEffect(() => {
    if (workspaceId) void load();
  }, [load, workspaceId]);
  const state = workspaceId ? states[workspaceId] : undefined;
  return useMemo(
    () => {
      const current =
        state ??
        (workspaceId
          ? initialMyTasksState
          : { ...initialMyTasksState, loading: false });
      return {
        ...current,
        overdueAndTodayCount: countOverdueAndToday(current.data?.tasks ?? []),
        load,
        completeTask,
      };
    },
    [completeTask, load, state, workspaceId],
  );
}
