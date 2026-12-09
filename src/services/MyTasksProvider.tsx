import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { moveBoardTask } from "./boardApi";
import {
  countOverdueAndToday,
  loadMyTasks,
  sortMyTasks,
} from "./myTasks";
import { notifyTaskDataChanged, TASKS_CHANGED_EVENT } from "./taskTable";
import {
  MyTasksContext,
  initialMyTasksState,
} from "./myTasksContext";
import type {
  MyTasksContextValue,
  MyTasksState,
} from "./myTasksContext";

export function MyTasksProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(initialMyTasksState);
  const stateRef = useRef(state);
  const generation = useRef(0);
  const mounted = useRef(false);
  const request = useRef<{
    controller: AbortController;
    promise: Promise<void>;
  } | null>(null);

  const update = useCallback((change: (current: MyTasksState) => MyTasksState) => {
    const next = change(stateRef.current);
    stateRef.current = next;
    setState(next);
  }, []);

  const load = useCallback(
    (force = false) => {
      if (!force && stateRef.current.data) return Promise.resolve();
      if (!force && request.current) return request.current.promise;
      request.current?.controller.abort();

      const version = ++generation.current;
      const controller = new AbortController();
      update((current) => ({ ...current, loading: true, error: "" }));
      const promise = loadMyTasks(controller.signal)
        .then((data) => {
          if (generation.current === version && mounted.current)
            update((current) => ({
              ...current,
              data,
              loading: false,
              error: "",
            }));
        })
        .catch((error: unknown) => {
          if (
            generation.current === version &&
            mounted.current &&
            !controller.signal.aborted
          )
            update((current) => ({
              ...current,
              loading: false,
              error:
                error instanceof Error
                  ? error.message
                  : "Could not load assigned tasks.",
            }));
        })
        .finally(() => {
          if (generation.current === version) request.current = null;
        });
      request.current = { controller, promise };
      return promise;
    },
    [update],
  );

  const completeTask = useCallback(
    async (taskId: string) => {
      const current = stateRef.current;
      const item = current.data?.tasks.find(
        (candidate) => candidate.task.id === taskId,
      );
      if (!item) return;
      if (!item.canComplete || !item.doneColumnId)
        throw new Error("This task cannot be completed in its current project.");
      if (current.pendingTaskIds.has(taskId)) return;

      update((value) => {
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
        if (mounted.current) notifyTaskDataChanged();
      } catch (error) {
        if (mounted.current)
          update((value) => {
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
          update((value) => {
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
    const onTasksChanged = () => {
      if (stateRef.current.data) void load(true);
    };
    const onSignOut = () => {
      request.current?.controller.abort();
      request.current = null;
      generation.current++;
      update(() => ({ ...initialMyTasksState, loading: false }));
    };
    window.addEventListener(TASKS_CHANGED_EVENT, onTasksChanged);
    window.addEventListener("auth:signout", onSignOut);
    return () => {
      mounted.current = false;
      request.current?.controller.abort();
      request.current = null;
      window.removeEventListener(TASKS_CHANGED_EVENT, onTasksChanged);
      window.removeEventListener("auth:signout", onSignOut);
    };
  }, [load, update]);

  const value = useMemo(
    () => ({
      ...state,
      overdueAndTodayCount: countOverdueAndToday(state.data?.tasks ?? []),
      load,
      completeTask,
    }),
    [completeTask, load, state],
  ) satisfies MyTasksContextValue;

  return (
    <MyTasksContext.Provider value={value}>{children}</MyTasksContext.Provider>
  );
}
