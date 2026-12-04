import { useCallback, useEffect, useRef, useState } from "react";
import type { BoardColumn, BoardData, BoardTask } from "../types/board";
import {
  createBoardColumn,
  createBoardTask,
  deleteBoardColumn,
  loadBoard,
  moveBoardTask,
  renameBoardColumn,
  taskTitleSchema,
} from "./boardApi";

type State = {
  owner: string;
  data: BoardData | null;
  loading: boolean;
  error: string;
  pendingTasks: string[];
  columnBusy: boolean;
};
const empty: State = {
  owner: "",
  data: null,
  loading: true,
  error: "",
  pendingTasks: [],
  columnBusy: false,
};
export function useBoard(projectId: string) {
  const [state, setState] = useState<State>(empty);
  const current = useRef(state);
  const generation = useRef(0);
  const [retry, setRetry] = useState(0);
  const update = useCallback((change: (value: State) => State) => {
    current.current = change(current.current);
    setState(current.current);
  }, []);
  useEffect(() => {
    const version = ++generation.current;
    const controller = new AbortController();
    update(() => ({ ...empty, owner: projectId }));
    void loadBoard(projectId, controller.signal)
      .then((data) => {
        if (generation.current === version)
          update(() => ({ ...empty, owner: projectId, data, loading: false }));
      })
      .catch((error) => {
        if (generation.current === version && !controller.signal.aborted)
          update(() => ({
            ...empty,
            owner: projectId,
            loading: false,
            error:
              error instanceof Error ? error.message : "Could not load board.",
          }));
      });
    return () => {
      generation.current = version + 1;
      controller.abort();
    };
  }, [projectId, retry, update]);
  function writable() {
    const data = current.current.data;
    if (!data?.canEdit || data.project.id !== projectId)
      throw new Error("This board is read-only.");
    if (current.current.columnBusy)
      throw new Error("Wait for the column change to finish.");
    return data;
  }
  async function addTask(columnId: string, input: string) {
    const data = writable();
    if (!data.columns.some((column) => column.id === columnId))
      throw new Error("Column not found.");
    const title = taskTitleSchema.parse(input);
    const version = generation.current;
    const id = `pending-${crypto.randomUUID()}`;
    const optimistic: BoardTask = {
      id,
      projectId,
      columnId,
      title,
      description: "",
      assigneeId: null,
      dueDate: null,
      reference: `${data.project.key}-…`,
      priority: "medium",
      labels: [],
      assigneeIds: [],
      checklist: [],
    };
    update((value) => ({
      ...value,
      data: { ...value.data!, tasks: [...value.data!.tasks, optimistic] },
      pendingTasks: [...value.pendingTasks, id],
    }));
    try {
      const saved = await createBoardTask(
        projectId,
        columnId,
        title,
        data.project.key,
      );
      if (generation.current === version)
        update((value) => ({
          ...value,
          data: {
            ...value.data!,
            tasks: value.data!.tasks.map((task) =>
              task.id === id ? saved : task,
            ),
          },
        }));
    } catch (error) {
      if (generation.current === version)
        update((value) => ({
          ...value,
          data: {
            ...value.data!,
            tasks: value.data!.tasks.filter((task) => task.id !== id),
          },
        }));
      throw error;
    } finally {
      if (generation.current === version)
        update((value) => ({
          ...value,
          pendingTasks: value.pendingTasks.filter((taskId) => taskId !== id),
        }));
    }
  }
  async function moveTask(taskId: string, columnId: string) {
    const data = writable();
    const original = data.tasks.find((task) => task.id === taskId);
    if (!original || current.current.pendingTasks.includes(taskId)) return;
    if (!data.columns.some((column) => column.id === columnId))
      throw new Error("Column not found.");
    if (original.columnId === columnId) return;
    const version = generation.current;
    update((value) => ({
      ...value,
      data: {
        ...value.data!,
        tasks: value.data!.tasks.map((task) =>
          task.id === taskId ? { ...task, columnId } : task,
        ),
      },
      pendingTasks: [...value.pendingTasks, taskId],
    }));
    try {
      await moveBoardTask(taskId, columnId);
    } catch (error) {
      if (generation.current === version)
        update((value) => ({
          ...value,
          data: {
            ...value.data!,
            tasks: value.data!.tasks.map((task) =>
              task.id === taskId
                ? { ...task, columnId: original.columnId }
                : task,
            ),
          },
        }));
      throw error;
    } finally {
      if (generation.current === version)
        update((value) => ({
          ...value,
          pendingTasks: value.pendingTasks.filter((id) => id !== taskId),
        }));
    }
  }
  async function changeColumn(column: BoardColumn | null, name: string) {
    const data = writable();
    if (
      column &&
      !data.columns.some(
        (item) => item.id === column.id && item.projectId === projectId,
      )
    )
      throw new Error("Column not found.");
    const version = generation.current;
    update((value) => ({ ...value, columnBusy: true }));
    try {
      const saved = column
        ? await renameBoardColumn(column, name)
        : await createBoardColumn(
            projectId,
            name,
            Math.max(-1, ...data.columns.map((item) => item.position)) + 1,
          );
      if (generation.current === version)
        update((value) => ({
          ...value,
          data: {
            ...value.data!,
            columns: column
              ? value.data!.columns.map((item) =>
                  item.id === column.id ? saved : item,
                )
              : [...value.data!.columns, saved],
          },
        }));
    } finally {
      if (generation.current === version)
        update((value) => ({ ...value, columnBusy: false }));
    }
  }
  async function removeColumn(columnId: string, destinationId?: string) {
    const data = writable();
    if (
      !data.columns.some(
        (column) => column.id === columnId && column.projectId === projectId,
      )
    )
      throw new Error("Column not found.");
    if (current.current.pendingTasks.length)
      throw new Error("Wait for task changes to finish.");
    const tasks = data.tasks.filter((task) => task.columnId === columnId);
    if (
      tasks.length &&
      (!destinationId ||
        !data.columns.some(
          (column) => column.id === destinationId && column.id !== columnId,
        ))
    )
      throw new Error("Choose where to move the tasks.");
    const version = generation.current;
    update((value) => ({ ...value, columnBusy: true }));
    try {
      // The current contract has no atomic move-and-delete operation. Keep each
      // successful move visible and resync on failure rather than fabricate rollback.
      for (const task of tasks) {
        await moveBoardTask(task.id, destinationId!);
        if (generation.current !== version) return;
        update((value) => ({
          ...value,
          data: {
            ...value.data!,
            tasks: value.data!.tasks.map((item) =>
              item.id === task.id
                ? { ...item, columnId: destinationId! }
                : item,
            ),
          },
        }));
      }
      await deleteBoardColumn(columnId);
      if (generation.current === version)
        update((value) => ({
          ...value,
          data: {
            ...value.data!,
            columns: value.data!.columns.filter(
              (column) => column.id !== columnId,
            ),
          },
        }));
    } catch (error) {
      try {
        const refreshed = await loadBoard(projectId);
        if (generation.current === version)
          update((value) => ({ ...value, data: refreshed }));
        if (!refreshed.columns.some((column) => column.id === columnId)) return;
      } catch {
        /* Keep confirmed moves visible; do not report a rollback we cannot verify. */
      }
      throw error;
    } finally {
      if (generation.current === version)
        update((value) => ({ ...value, columnBusy: false }));
    }
  }
  return {
    ...(state.owner === projectId ? state : empty),
    reload: () => setRetry((value) => value + 1),
    addTask,
    moveTask,
    changeColumn,
    removeColumn,
  };
}
