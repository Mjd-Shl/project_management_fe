import type { BoardTask } from "../../types/shared/board";

/** Insert at a zero-based position in the destination, excluding the moving card. */
export function placeTask(
  tasks: BoardTask[],
  taskId: string,
  columnId: string,
  index: number,
) {
  const task = tasks.find((item) => item.id === taskId);
  if (!task) throw new Error("Task not found.");
  const rest = tasks.filter((item) => item.id !== taskId);
  const siblings = rest.filter((item) => item.columnId === columnId);
  const position = Math.max(0, Math.min(index, siblings.length));
  const next = siblings[position];
  const previous = siblings[position - 1];
  const insertion = next
    ? rest.findIndex((item) => item.id === next.id)
    : previous
      ? rest.findIndex((item) => item.id === previous.id) + 1
      : rest.length;
  rest.splice(insertion, 0, { ...task, columnId });
  return rest;
}
