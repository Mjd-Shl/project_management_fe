import {
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  pointerWithin,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type {
  CollisionDetection,
  DragEndEvent,
  DragStartEvent,
  KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { useBoard } from "./useBoard";

export function useBoardDrag(board: ReturnType<typeof useBoard>) {
  const { data } = board;
  const [dragging, setDragging] = useState<{
    id: string;
    kind: "task" | "column";
    projectId: string;
    width: number;
    height: number;
  } | null>(null);
  const [focusTarget, setFocusTarget] = useState<{
    id: string;
    projectId: string;
  } | null>(null);
  const restoredFocus = useRef(focusTarget);
  useEffect(() => {
    if (
      !focusTarget ||
      board.columnBusy ||
      restoredFocus.current === focusTarget
    )
      return;
    restoredFocus.current = focusTarget;
    if (data?.project.id !== focusTarget.projectId) return;
    if (
      document.activeElement !== document.body &&
      !document.activeElement?.hasAttribute("data-drag-id")
    )
      return;
    const handle = Array.from(
      document.querySelectorAll<HTMLButtonElement>("button[data-drag-id]"),
    ).find(
      (button) =>
        button.dataset.dragId === focusTarget.id &&
        button.dataset.boardProject === focusTarget.projectId,
    );
    handle?.focus({ preventScroll: true });
  }, [focusTarget, board.columnBusy, data?.project.id]);
  const keyboardCoordinates: KeyboardCoordinateGetter = (event, args) => {
    if (!data || !args.context.active) return;
    if (args.context.active?.data.current?.kind === "column") {
      const overId = String(args.context.over?.id ?? args.context.active.id);
      const index = data.columns.findIndex((column) => column.id === overId);
      const delta =
        event.code === "ArrowRight" ? 1 : event.code === "ArrowLeft" ? -1 : 0;
      const target = delta && data.columns[index + delta];
      if (!target) return;
      const rect = args.context.droppableRects.get(target.id);
      if (!rect) return;
      event.preventDefault();
      return { x: rect.left, y: rect.top };
    }
    const overId = String(args.context.over?.id ?? args.context.active.id);
    const current = data.tasks.find((task) => task.id === overId);
    const columnId = current?.columnId ?? overId;
    const columns = data.columns;
    const columnIndex = columns.findIndex((column) => column.id === columnId);
    const siblings = data.tasks.filter((task) => task.columnId === columnId);
    const index = Math.max(
      0,
      siblings.findIndex((task) => task.id === overId),
    );
    let target: string | undefined;
    if (event.code === "ArrowLeft" || event.code === "ArrowRight") {
      const column =
        columns[columnIndex + (event.code === "ArrowRight" ? 1 : -1)];
      if (column)
        target =
          data.tasks.filter((task) => task.columnId === column.id)[index]?.id ??
          column.id;
    } else if (event.code === "ArrowUp" || event.code === "ArrowDown") {
      target = siblings[index + (event.code === "ArrowDown" ? 1 : -1)]?.id;
    }
    if (!target) return;
    const rect = args.context.droppableRects.get(target);
    if (!rect) return;
    event.preventDefault();
    return { x: rect.left, y: rect.top };
  };
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: keyboardCoordinates }),
  );
  const collisions: CollisionDetection = (args) => {
    const containers = args.droppableContainers.filter((item) =>
      args.active.data.current?.kind === "column"
        ? item.data.current?.kind === "column"
        : true,
    );
    const hits = pointerWithin({ ...args, droppableContainers: containers });
    if (args.pointerCoordinates && !hits.length) return [];
    if (hits.length)
      return hits
        .filter((hit) => data?.tasks.some((task) => task.id === hit.id))
        .slice(0, 1)
        .concat(hits)
        .slice(0, 1);
    return closestCenter({ ...args, droppableContainers: containers });
  };
  function drop(event: DragEndEvent) {
    setDragging(null);
    if (
      !data?.canEdit ||
      event.active.data.current?.projectId !== data.project.id ||
      !event.over ||
      event.active.id === event.over.id
    )
      return;
    const id = String(event.active.id);
    const overId = String(event.over.id);
    let operation: Promise<void>;
    if (event.active.data.current?.kind === "column") {
      const ids = data.columns.map((column) => column.id);
      const from = ids.indexOf(id),
        to = ids.indexOf(overId);
      if (from < 0 || to < 0) return;
      ids.splice(to, 0, ids.splice(from, 1)[0]);
      operation = board.reorderColumns(ids);
    } else {
      const target = data.tasks.find((task) => task.id === overId);
      const columnId = target?.columnId ?? overId;
      const siblings = data.tasks.filter(
        (task) => task.columnId === columnId && task.id !== id,
      );
      const originalIndex = data.tasks
        .filter((task) => task.columnId === columnId)
        .findIndex((task) => task.id === id);
      let index = target
        ? siblings.findIndex((task) => task.id === target.id)
        : siblings.length;
      if (
        target &&
        originalIndex >= 0 &&
        originalIndex <
          data.tasks
            .filter((task) => task.columnId === columnId)
            .findIndex((task) => task.id === overId)
      )
        index++;
      operation = board.moveTask(id, columnId, index);
    }
    void operation
      .catch((error) =>
        toast.error(
          error instanceof Error
            ? error.message
            : "Could not save the move. Try again.",
        ),
      )
      .finally(() => {
        // Wait for React to re-enable the saved or rolled-back handle before focusing it.
        if (event.activatorEvent instanceof KeyboardEvent)
          setFocusTarget({ id, projectId: data.project.id });
      });
  }
  function start({ active }: DragStartEvent) {
    if (!data?.canEdit || board.columnBusy || board.pendingTasks.length) return;
    const rect = active.rect.current.initial;
    setDragging({
      id: String(active.id),
      projectId: data.project.id,
      kind: active.data.current?.kind,
      width: rect?.width ?? 272,
      height: rect?.height ?? 80,
    });
  }
  return {
    dragging,
    sensors,
    collisions,
    drop,
    start,
    cancel: () => setDragging(null),
  };
}
