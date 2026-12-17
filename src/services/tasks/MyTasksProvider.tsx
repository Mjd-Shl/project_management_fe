import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { moveBoardTask } from "../../apis/board/boardApi";
import { loadMyTasks } from "../../apis/tasks/myTasksApi";
import type { MyTasksProviderProps, Request, TaskChangeEventDetail } from "../../types/services/tasks/MyTasksProvider";
import type { MyTasksContextValue, MyTasksState } from "../../types/services/tasks/myTasksContext";
import type { MyTasksProjectData } from "../../types/services/tasks/myTasks";
import { sortMyTasks } from "./myTasks";
import {
  initialMyTasksState,
  MyTasksContext,
} from "./myTasksContext";
import { notifyTaskDataChanged, TASKS_CHANGED_EVENT } from "./taskTable";

export function MyTasksProvider({ children }: MyTasksProviderProps) {
  const [states, setStates] = useState<Record<string, MyTasksState>>({});
  const statesRef = useRef(states);
  const generations = useRef(new Map<string, number>());
  const requests = useRef(new Map<string, Request>());
  const mounted = useRef(false);

  const update = useCallback(
    (
      workspaceId: string,
      change: (current: MyTasksState) => MyTasksState,
    ) => {
      const next = {
        ...statesRef.current,
        [workspaceId]: change(
          statesRef.current[workspaceId] ?? initialMyTasksState,
        ),
      };
      statesRef.current = next;
      setStates(next);
    },
    [],
  );

  const load = useCallback(
    (
      workspaceId: string,
      force = false,
      projectData?: MyTasksProjectData,
    ) => {
      const current = statesRef.current[workspaceId];
      if (!force && current?.data) return Promise.resolve();
      const pending = requests.current.get(workspaceId);
      if (!force && pending) return pending.promise;
      pending?.controller.abort();

      const version = (generations.current.get(workspaceId) ?? 0) + 1;
      generations.current.set(workspaceId, version);
      const controller = new AbortController();
      update(workspaceId, (value) => ({
        ...value,
        loading: true,
        error: "",
      }));
      const promise = loadMyTasks(workspaceId, controller.signal, projectData)
        .then((data) => {
          if (
            generations.current.get(workspaceId) === version &&
            mounted.current
          )
            update(workspaceId, (value) => ({
              ...value,
              data,
              loading: false,
              error: "",
            }));
        })
        .catch((error: unknown) => {
          if (
            generations.current.get(workspaceId) === version &&
            mounted.current &&
            !controller.signal.aborted
          )
            update(workspaceId, (value) => ({
              ...value,
              loading: false,
              error:
                error instanceof Error
                  ? error.message
                  : "Could not load assigned tasks.",
            }));
        })
        .finally(() => {
          if (generations.current.get(workspaceId) === version)
            requests.current.delete(workspaceId);
        });
      requests.current.set(workspaceId, { controller, promise });
      return promise;
    },
    [update],
  );

  const completeTask = useCallback(
    async (workspaceId: string, taskId: string) => {
      const current = statesRef.current[workspaceId];
      const item = current?.data?.tasks.find(
        (candidate) => candidate.task.id === taskId,
      );
      if (!item) return;
      if (!item.canComplete || !item.doneColumnId)
        throw new Error("This task cannot be completed in its current project.");
      if (current.pendingTaskIds.has(taskId)) return;

      update(workspaceId, (value) => {
        const pendingTaskIds = new Set(value.pendingTaskIds);
        pendingTaskIds.add(taskId);
        return {
          ...value,
          pendingTaskIds,
          data: value.data
            ? {
                ...value.data,
                tasks: value.data.tasks.filter(
                  (candidate) => candidate.task.id !== taskId,
                ),
              }
            : null,
        };
      });

      try {
        await moveBoardTask(taskId, item.doneColumnId);
        if (mounted.current) notifyTaskDataChanged(workspaceId);
      } catch (error) {
        if (mounted.current)
          update(workspaceId, (value) => {
            const pendingTaskIds = new Set(value.pendingTaskIds);
            pendingTaskIds.delete(taskId);
            return {
              ...value,
              pendingTaskIds,
              data: value.data
                ? {
                    ...value.data,
                    tasks: sortMyTasks([...value.data.tasks, item]),
                  }
                : value.data,
            };
          });
        throw error instanceof Error
          ? error
          : new Error("Could not complete task.");
      } finally {
        if (mounted.current)
          update(workspaceId, (value) => {
            if (!value.pendingTaskIds.has(taskId)) return value;
            const pendingTaskIds = new Set(value.pendingTaskIds);
            pendingTaskIds.delete(taskId);
            return { ...value, pendingTaskIds };
          });
      }
    },
    [update],
  );

  useEffect(() => {
    mounted.current = true;
    const activeRequests = requests.current;
    const onTasksChanged = (event: Event) => {
      const workspaceId = (
        event as CustomEvent<TaskChangeEventDetail | undefined>
      ).detail?.workspaceId;
      const workspaceIds = workspaceId
        ? [workspaceId]
        : Object.keys(statesRef.current);
      for (const id of workspaceIds) void load(id, true);
    };
    const onSignOut = () => {
      for (const request of activeRequests.values())
        request.controller.abort();
      activeRequests.clear();
      generations.current.clear();
      statesRef.current = {};
      setStates({});
    };
    window.addEventListener(TASKS_CHANGED_EVENT, onTasksChanged);
    window.addEventListener("auth:signout", onSignOut);
    return () => {
      mounted.current = false;
      for (const request of activeRequests.values())
        request.controller.abort();
      activeRequests.clear();
      window.removeEventListener(TASKS_CHANGED_EVENT, onTasksChanged);
      window.removeEventListener("auth:signout", onSignOut);
    };
  }, [load]);

  const value = useMemo(
    () =>
      ({
        states,
        load,
        completeTask,
      }) satisfies MyTasksContextValue,
    [completeTask, load, states],
  );

  return (
    <MyTasksContext.Provider value={value}>{children}</MyTasksContext.Provider>
  );
}
