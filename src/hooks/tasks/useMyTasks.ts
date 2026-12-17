import { useCallback, useContext, useEffect, useMemo } from "react";
import type { MyTasksProjectData } from "../../types/services/tasks/myTasks";
import { countOverdueAndToday } from "../../services/tasks/myTasks";
import { MyTasksContext, initialMyTasksState } from "../../services/tasks/myTasksContext";

export function useMyTasks(workspaceId?: string, deferInitialLoad = false) {
  const { states, load: loadWorkspace, completeTask: completeWorkspaceTask } =
    useContext(MyTasksContext);
  const load = useCallback(
    (force = false, projectData?: MyTasksProjectData) =>
      workspaceId
        ? loadWorkspace(workspaceId, force, projectData)
        : Promise.resolve(),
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
    if (workspaceId && !deferInitialLoad) void load();
  }, [deferInitialLoad, load, workspaceId]);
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
