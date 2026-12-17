import { describe, expect, it } from "vitest";
import { boardTask } from "../../src/apis/board/boardApi";
import { createSeed } from "../../src/apis/mocks/data";
import { placeTask } from "../../src/services/board/boardOrdering";

const tasks = () => createSeed().tasks.map((task) => boardTask(task, "WEB"));
describe("board ordering", () => {
  it("moves within a column without mutating the snapshot", () => {
    const initial = tasks();
    const moved = placeTask(initial, "task-1", "column-0", 2);
    expect(
      moved
        .filter((task) => task.columnId === "column-0")
        .map((task) => task.id),
    ).toEqual(["task-2", "task-3", "task-1"]);
    expect(initial[0].id).toBe("task-1");
  });
  it("inserts at the beginning and end of another column", () => {
    const first = placeTask(tasks(), "task-1", "column-1", 0);
    expect(
      first
        .filter((task) => task.columnId === "column-1")
        .map((task) => task.id),
    ).toEqual(["task-1", "task-4", "task-5", "task-6"]);
    const last = placeTask(tasks(), "task-1", "column-1", 99);
    expect(
      last
        .filter((task) => task.columnId === "column-1")
        .map((task) => task.id),
    ).toEqual(["task-4", "task-5", "task-6", "task-1"]);
    expect(last).toHaveLength(tasks().length);
    expect(new Set(last.map((task) => task.id)).size).toBe(last.length);
  });
  it("supports empty destinations and preserves metadata", () => {
    const initial = tasks();
    const moved = placeTask(initial, "task-1", "empty", 0);
    expect(moved.find((task) => task.id === "task-1")).toEqual({
      ...initial[0],
      columnId: "empty",
    });
  });
  it("rejects missing cards", () => {
    expect(() => placeTask(tasks(), "missing", "column-0", 0)).toThrow(
      "Task not found.",
    );
  });
});
