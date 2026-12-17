import { placeTask } from "./boardOrdering";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BoardColumn, BoardData, BoardTask } from "../types/board";
import { taskStatus, type TaskTableQuery } from "./taskTable";
import { notifyTaskDataChanged } from "./taskTable";
import {
  taskChangeAffectsMyTasks,
  taskMoveAffectsMyTasks,
} from "./myTasks";
import { useMyTasks } from "./myTasksContext";
import {
  createBoardColumn,
  createBoardTask,
  deleteBoardColumn,
  loadBoard,
  loadBoardTasks,
  moveBoardTask,
  renameBoardColumn,
  orderBoardColumns,
  taskTitleSchema,
} from "./boardApi";

type State = {
  owner: string;
  data: BoardData | null;
  loading: boolean;
  error: string;
  pendingTasks: string[];
  columnBusy: boolean;
  detailSaving: Record<string, string[]>;
};
const empty: State = {
  owner: "",
  data: null,
  loading: true,
  error: "",
  pendingTasks: [],
  columnBusy: false,
  detailSaving: {},
};
export function useBoard(projectId: string, taskQuery?: TaskTableQuery) {
  const [state, setState] = useState<State>(empty);
  const workspaceId =
    state.owner === projectId ? state.data?.workspace.id : undefined;
  const myTasks = useMyTasks(workspaceId);
  const current = useRef(state);
  const generation = useRef(0);
  const renderVersion = generation.current;
  const [retry, setRetry] = useState(0);
  const update = useCallback((change: (value: State) => State) => {
    current.current = change(current.current);
    setState(current.current);
  }, []);
  useEffect(() => {
    const version = ++generation.current;
    const controller = new AbortController();
    const currentData =
      current.current.data?.project.id === projectId
        ? current.current.data
        : null;
    const tasksOnly = !!currentData && !!taskQuery;
    update((value) =>
      tasksOnly
        ? { ...value, error: "" }
        : { ...empty, owner: projectId },
    );
    const load = tasksOnly
      ? loadBoardTasks(projectId, currentData.project.key, taskQuery, controller.signal)
          .then((tasks) => ({ ...currentData, tasks }))
      : loadBoard(projectId, controller.signal, taskQuery);
    void load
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
  }, [projectId, retry, taskQuery, update]);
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
      completedAt:
        taskStatus(data.columns.find((column) => column.id === columnId))
          .variant === "done"
          ? new Date().toISOString()
          : null,
      reference: `${data.project.key}-…`,
      priority: "MEDIUM",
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
      if (
        myTasks.data &&
        taskChangeAffectsMyTasks(null, saved, myTasks.data.user.id)
      )
        notifyTaskDataChanged(data.workspace.id);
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
  async function moveTask(taskId: string, columnId: string, index?: number) {
    const data = writable();
    const original = data.tasks.find((task) => task.id === taskId);
    if (!original || current.current.pendingTasks.length) return;
    if (!data.columns.some((column) => column.id === columnId))
      throw new Error("Column not found.");
    const siblings = data.tasks.filter(
      (task) => task.columnId === columnId && task.id !== taskId,
    );
    const position = Math.max(
      0,
      Math.min(index ?? siblings.length, siblings.length),
    );
    const originalIndex = data.tasks
      .filter((task) => task.columnId === columnId)
      .findIndex((task) => task.id === taskId);
    if (
      original.columnId === columnId &&
      (index === undefined || originalIndex === position)
    )
      return;
    const version = generation.current;
    const tasks = placeTask(data.tasks, taskId, columnId, position);
    // Serialize ordering mutations so rollback cannot overwrite a later move.
    update((value) => ({
      ...value,
      columnBusy: true,
      pendingTasks: [...value.pendingTasks, taskId],
      data: { ...value.data!, tasks },
    }));
    try {
      await moveBoardTask(
        taskId,
        columnId,
        siblings[position]?.id ?? null,
        siblings[position - 1]?.id ?? null,
      );
      if (
        myTasks.data &&
        taskMoveAffectsMyTasks(
          original,
          data.columns.find((column) => column.id === original.columnId),
          data.columns.find((column) => column.id === columnId),
          myTasks.data.user.id,
        )
      )
        notifyTaskDataChanged(data.workspace.id);
    } catch (error) {
      if (generation.current === version)
        update((value) => ({
          ...value,
          data: { ...value.data!, tasks: data.tasks },
        }));
      throw error;
    } finally {
      if (generation.current === version)
        update((value) => ({
          ...value,
          columnBusy: false,
          pendingTasks: value.pendingTasks.filter((id) => id !== taskId),
        }));
    }
  }
  async function reorderColumns(columnIds: string[]) {
    const data = writable();
    if (current.current.pendingTasks.length)
      throw new Error("Wait for task changes to finish.");
    if (
      columnIds.length !== data.columns.length ||
      new Set(columnIds).size !== columnIds.length ||
      columnIds.some((id) => !data.columns.some((column) => column.id === id))
    )
      throw new Error("Invalid column order.");
    if (columnIds.every((id, index) => id === data.columns[index].id)) return;
    const version = generation.current;
    const columns = columnIds.map((id, position) => ({
      ...data.columns.find((column) => column.id === id)!,
      position,
    }));
    update((value) => ({
      ...value,
      columnBusy: true,
      data: { ...value.data!, columns },
    }));
    try {
      await orderBoardColumns(projectId, columnIds);
    } catch (error) {
      if (generation.current === version)
        update((value) => ({
          ...value,
          data: { ...value.data!, columns: data.columns },
        }));
      throw error;
    } finally {
      if (generation.current === version)
        update((value) => ({ ...value, columnBusy: false }));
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
    let myTasksChanged = false;
    update((value) => ({ ...value, columnBusy: true }));
    try {
      // The current contract has no atomic move-and-delete operation. Keep each
      // successful move visible and resync on failure rather than fabricate rollback.
      for (const task of tasks) {
        await moveBoardTask(task.id, destinationId!);
        if (
          myTasks.data &&
          taskMoveAffectsMyTasks(
            task,
            data.columns.find((column) => column.id === task.columnId),
            data.columns.find((column) => column.id === destinationId),
            myTasks.data.user.id,
          )
        )
          myTasksChanged = true;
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
      if (myTasksChanged) notifyTaskDataChanged(data.workspace.id);
      if (generation.current === version)
        update((value) => ({ ...value, columnBusy: false }));
    }
  }
  function applyTaskChange(taskId: string, patch: Partial<BoardTask>) {
    if (
      generation.current !== renderVersion ||
      current.current.owner !== projectId
    )
      return;
    update((value) => ({
      ...value,
      data: value.data
        ? {
            ...value.data,
            tasks: (patch.columnId &&
            value.data.tasks.find((task) => task.id === taskId)?.columnId !==
              patch.columnId
              ? placeTask(
                  value.data.tasks,
                  taskId,
                  patch.columnId,
                  value.data.tasks.filter(
                    (task) => task.columnId === patch.columnId,
                  ).length,
                )
              : value.data.tasks
            ).map((task) =>
              task.id === taskId ? { ...task, ...patch } : task,
            ),
          }
        : null,
    }));
  }
  function removeSavedTask(taskId: string) {
    if (
      generation.current !== renderVersion ||
      current.current.owner !== projectId
    )
      return;
    update((value) => ({
      ...value,
      data: value.data
        ? {
            ...value.data,
            tasks: value.data.tasks.filter((task) => task.id !== taskId),
          }
        : null,
    }));
  }
  function hasDetailSaves(taskId: string) {
    return !!current.current.detailSaving[taskId]?.length;
  }
  function beginDetailSave(taskId: string, field = "archive") {
    const version = generation.current,
      active = current.current.detailSaving[taskId] ?? [];
    if (
      version !== renderVersion ||
      current.current.owner !== projectId ||
      !current.current.data?.canEdit ||
      active.includes(field) ||
      active.includes("archive") ||
      (field === "archive" && active.length)
    )
      return null;
    update((value) => ({
      ...value,
      pendingTasks: [...new Set([...value.pendingTasks, taskId])],
      detailSaving: { ...value.detailSaving, [taskId]: [...active, field] },
    }));
    return () => {
      if (generation.current !== version) return;
      update((value) => {
        const remaining = (value.detailSaving[taskId] ?? []).filter(
          (item) => item !== field,
        );
        return {
          ...value,
          detailSaving: { ...value.detailSaving, [taskId]: remaining },
          pendingTasks: remaining.length
            ? value.pendingTasks
            : value.pendingTasks.filter((id) => id !== taskId),
        };
      });
    };
  }
  return {
    ...(state.owner === projectId ? state : empty),
    reload: () => setRetry((value) => value + 1),
    addTask,
    moveTask,
    reorderColumns,
    changeColumn,
    removeColumn,
    applyTaskChange,
    removeSavedTask,
    beginDetailSave,
    hasDetailSaves,
  };
}
