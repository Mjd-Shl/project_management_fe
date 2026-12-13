import { useEffect, useRef, useState } from "react";
import { ApiError } from "../apis/client";
import { patchTask } from "./taskDetailApi";
import type { TaskPatch } from "./taskDetailApi";
import type { BoardTask } from "../types/board";
import type { useBoard } from "./useBoard";
import { taskChangeAffectsMyTasks } from "./myTasks";
import { useMyTasks } from "./myTasksContext";
import { notifyTaskDataChanged } from "./taskTable";
export type TaskBoard = ReturnType<typeof useBoard>;
export function useTaskEdits(board: TaskBoard, task: BoardTask) {
  const myTasks = useMyTasks(board.data?.workspace.id);
  const [state, setState] = useState<{
    saving: Record<string, boolean>;
    errors: Record<string, string>;
    saved: Record<string, boolean>;
    drafts: Partial<BoardTask>;
  }>({ saving: {}, errors: {}, saved: {}, drafts: {} });
  const pending = useRef(new Set<string>()),
    mounted = useRef(true),
    attempts = useRef(new Map<string, () => Promise<boolean>>());
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  async function save(
    field: string,
    patch: TaskPatch,
    operation?: () => Promise<Partial<BoardTask>>,
  ) {
    if (!board.data?.canEdit || pending.current.has(field)) return false;
    const finish = board.beginDetailSave(task.id, field);
    if (!finish) return false;
    pending.current.add(field);
    attempts.current.set(field, () => save(field, patch, operation));
    if (mounted.current)
      setState((value) => ({
        ...value,
        saving: { ...value.saving, [field]: true },
        errors: { ...value.errors, [field]: "" },
        drafts: { ...value.drafts, ...patch },
      }));
    try {
      let savedChanges: Partial<BoardTask>;
      if (operation) {
        const changed = await operation();
        savedChanges = { ...patch, ...changed };
        board.applyTaskChange(task.id, { ...patch, ...changed });
      } else {
        const saved = await patchTask(task.id, patch, board.data.project.key);
        const changed = Object.fromEntries(
          Object.keys(patch).map((key) => [key, saved[key as keyof BoardTask]]),
        ) as Partial<BoardTask>;
        if (patch.assigneeIds) changed.assigneeId = saved.assigneeId;
        savedChanges = changed;
        board.applyTaskChange(task.id, changed);
      }
      const savedTask = { ...task, ...savedChanges };
      const assignmentChanged =
        patch.assigneeId !== undefined || patch.assigneeIds !== undefined;
      const dueDateChanged =
        patch.dueDate !== undefined && savedTask.dueDate !== task.dueDate;
      if (
        myTasks.data &&
        board.data &&
        ((assignmentChanged &&
          taskChangeAffectsMyTasks(task, savedTask, myTasks.data.user.id)) ||
          (dueDateChanged &&
            taskChangeAffectsMyTasks(task, savedTask, myTasks.data.user.id)))
      )
        notifyTaskDataChanged(board.data.workspace.id);
      if (mounted.current)
        setState((value) => ({
          ...value,
          saved: { ...value.saved, [field]: true },
        }));
      return true;
    } catch (error) {
      let message =
        error instanceof Error
          ? error.message
          : "Could not save this field. Try again.";
      if (error instanceof ApiError && error.fields) {
        const first = error.fields[field] ?? Object.values(error.fields)[0];
        message = (Array.isArray(first) ? first[0] : first) || message;
      }
      if (mounted.current)
        setState((value) => ({
          ...value,
          errors: { ...value.errors, [field]: message },
        }));
      return false;
    } finally {
      finish();
      pending.current.delete(field);
      if (mounted.current)
        setState((value) => ({
          ...value,
          saving: { ...value.saving, [field]: false },
        }));
    }
  }
  const displayed = {
    ...task,
    ...Object.fromEntries(
      Object.entries(state.drafts).filter(([field]) => state.saving[field]),
    ),
  } as BoardTask;
  return {
    ...state,
    saving: {
      ...state.saving,
      ...Object.fromEntries(
        (board.detailSaving[task.id] ?? []).map((field) => [field, true]),
      ),
    },
    displayed,
    save,
    retry: (field: string) => attempts.current.get(field)?.(),
    isBusy: () => pending.current.size > 0 || board.hasDetailSaves(task.id),
  };
}
