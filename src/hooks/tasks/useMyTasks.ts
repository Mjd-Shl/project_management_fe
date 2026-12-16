import { useCallback, useContext, useEffect, useMemo } from "react";
import { countOverdueAndToday } from "../../services/tasks/myTasks";
import { MyTasksContext, initialMyTasksState } from "../../services/tasks/myTasksContext";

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
