import { setupServer } from "msw/node";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  boardTask,
  boardToday,
  createBoardColumn,
  createBoardTask,
  deleteBoardColumn,
  dueState,
  loadBoard,
  moveBoardTask,
  orderBoardColumns,
  renameBoardColumn,
} from "../../src/apis/board/boardApi";
import { columnSchema, hasProjectColumn, isValidColumnOrder } from "../../src/schemas/board/columnSchema";
import { taskTitleSchema } from "../../src/schemas/tasks/taskSchema";
import { createApiClient } from "../../src/apis/client";
import { db, resetDb } from "../../src/apis/mocks/db";
import { handlers } from "../../src/apis/mocks/handlers";

vi.mock("../../src/apis", async () => {
  const { createApiClient: create } = await import("../../src/apis/client");
  return {
    api: create({
      baseUrl: "http://localhost",
      fetch: (input, init) => globalThis.fetch(input, init),
    }),
  };
});
const server = setupServer(...handlers);
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterAll(() => server.close());
beforeEach(() => resetDb());
afterEach(() => server.resetHandlers());

describe("TL-112 board adapter and mock API", () => {
  it("loads project, permissions, columns and complete card metadata", async () => {
    const result = await loadBoard("website-redesign");
    expect(result.canEdit).toBe(true);
    expect(result.columns.map((column) => column.name)).toEqual([
      "Backlog",
      "In progress",
      "Review",
      "Done",
    ]);
    expect(result.tasks[0]).toMatchObject({
      reference: "WEB-18",
      priority: "HIGH",
      labels: ["Design"],
      assigneeIds: ["ali"],
      checklist: [{ done: true }, { done: false }],
    });
    expect(result.workspace.name).toBe("Atlas Studio");
  });
  it("rejects nonexistent projects", async () => {
    await expect(loadBoard("missing")).rejects.toMatchObject({ status: 404 });
  });
  it("loads every task across multiple pages", async () => {
    const template = db.tasks[0];
    db.tasks = Array.from({ length: 125 }, (_, index) => ({
      ...template,
      id: `paged-${index}`,
      reference: `WEB-${index + 1}`,
    }));
    const result = await loadBoard("website-redesign");
    expect(result.tasks).toHaveLength(125);
    expect(new Set(result.tasks.map((task) => task.id)).size).toBe(125);
  });
  it("creates tasks with trimmed titles and unique project references", async () => {
    const first = await createBoardTask(
      "website-redesign",
      "column-0",
      " First task ",
      "WEB",
    );
    const second = await createBoardTask(
      "website-redesign",
      "column-0",
      "Second task",
      "WEB",
    );
    expect(first.title).toBe("First task");
    expect(first.reference).toBe("WEB-30");
    expect(second.reference).toBe("WEB-31");
    expect(db.tasks.find((task) => task.id === first.id)?.columnId).toBe(
      "column-0",
    );
  });
  it("sets and clears completion timestamps when tasks enter and leave Done", async () => {
    const created = await createBoardTask(
      "website-redesign",
      "column-3",
      "Already done",
      "WEB",
    );
    expect(created.completedAt).toEqual(expect.any(String));
    expect(Number.isFinite(Date.parse(created.completedAt!))).toBe(true);

    await moveBoardTask("task-1", "column-3");
    const completed = db.tasks.find((task) => task.id === "task-1");
    expect(completed?.completedAt).toEqual(expect.any(String));

    await moveBoardTask("task-1", "column-0");
    expect(db.tasks.find((task) => task.id === "task-1")?.completedAt).toBeNull();
  });
  it("adds, renames and deletes an empty column using the current contract", async () => {
    const added = await createBoardColumn(
      "website-redesign",
      " Quality assurance ",
      4,
    );
    const renamed = await renameBoardColumn(added, "Ready to ship");
    expect(renamed).toMatchObject({
      name: "Ready to ship",
      position: 4,
      isDone: false,
    });
    await deleteBoardColumn(added.id);
    expect(db.columns.some((column) => column.id === added.id)).toBe(false);
  });
  it("requires tasks to be moved before a populated column is deleted", async () => {
    await expect(deleteBoardColumn("column-0")).rejects.toMatchObject({
      status: 409,
    });
    for (const task of db.tasks.filter((task) => task.columnId === "column-0"))
      await moveBoardTask(task.id, "column-1");
    await deleteBoardColumn("column-0");
    expect(
      db.tasks.filter((task) => task.columnId === "column-1"),
    ).toHaveLength(6);
  });
  it("marks Viewer boards read-only and refuses direct writes independently of the UI", async () => {
    db.session.role = "Viewer";
    expect((await loadBoard("website-redesign")).canEdit).toBe(false);
    await expect(
      createBoardTask("website-redesign", "column-0", "Forbidden", "WEB"),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      createBoardColumn("website-redesign", "Forbidden", 4),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      renameBoardColumn(db.columns[0], "Forbidden"),
    ).rejects.toMatchObject({ status: 403 });
    await expect(deleteBoardColumn("column-0")).rejects.toMatchObject({
      status: 403,
    });
    await expect(moveBoardTask("task-1", "column-1")).rejects.toMatchObject({
      status: 403,
    });
    expect(db.tasks).toHaveLength(12);
    expect(db.columns).toHaveLength(4);
  });
  it("keeps archived projects read-only", async () => {
    db.projects[0].archived = true;
    expect((await loadBoard("website-redesign")).canEdit).toBe(false);
  });
  it.each(["", "   ", "x".repeat(251)])(
    "rejects invalid task title %j",
    (title) => {
      expect(taskTitleSchema.safeParse(title).success).toBe(false);
    },
  );
  it.each(["", "   ", "x".repeat(61)])(
    "rejects invalid column name %j",
    (name) => {
      expect(columnSchema.safeParse({ name }).success).toBe(false);
    },
  );
  it("accepts only complete, unique column orders for the current project", () => {
    const columns = db.columns.slice(0, 2);
    const [first, second] = columns;
    const projectId = first.projectId;
    const reversed = [second.id, first.id];
    expect(isValidColumnOrder(columns, projectId, reversed)).toBe(true);
    expect(isValidColumnOrder(columns, projectId, [first.id])).toBe(false);
    expect(isValidColumnOrder(columns, projectId, [first.id, first.id])).toBe(false);
    expect(isValidColumnOrder(columns, projectId, [first.id, "missing"])).toBe(false);
    const mixed = [first, { ...second, projectId: "other" }];
    expect(hasProjectColumn(mixed, projectId, second.id)).toBe(false);
    expect(isValidColumnOrder(mixed, projectId, reversed)).toBe(false);
  });

  it("distinguishes overdue, today, future and completed tasks", () => {
    const task = boardTask(db.tasks[0], "WEB");
    expect(
      dueState({ ...task, dueDate: "2026-12-03" }, db.columns[0], "2026-12-04"),
    ).toBe("overdue");
    expect(
      dueState({ ...task, dueDate: "2026-12-04" }, db.columns[0], "2026-12-04"),
    ).toBe("today");
    expect(
      dueState({ ...task, dueDate: "2026-12-05" }, db.columns[0], "2026-12-04"),
    ).toBe("neutral");
    expect(
      dueState({ ...task, dueDate: "2026-12-03" }, db.columns[3], "2026-12-04"),
    ).toBe("neutral");
  });
  it("provides safe defaults for the current minimal task response", () => {
    const minimal = {
      id: "task-1",
      projectId: "website-redesign",
      columnId: "column-0",
      title: "Minimal",
      description: "",
      assigneeId: "ali",
      dueDate: null,
      completedAt: null,
    };
    expect(boardTask(minimal, "WEB")).toMatchObject({
      reference: "WEB-1",
      priority: "MEDIUM",
      labels: [],
      assigneeIds: ["ali"],
      checklist: [],
    });
  });
  it("does not assign another project column to a task", async () => {
    db.columns.push({
      id: "foreign",
      projectId: "another-project",
      name: "Other",
      position: 0,
      isDone: false,
    });
    const client = createApiClient({ baseUrl: "http://localhost" });
    await expect(
      client.request("/api/v1/tasks/{taskId}/move", "post", {
        params: { taskId: "task-1" },
        body: { columnId: "foreign" },
      }),
    ).rejects.toMatchObject({ status: 400 });
  });
});

describe("calendar date safety", () => {
  it.each(["not-a-date", "2026-99-99", "0000-00-00", "2026-02-30"])(
    "ignores malformed due date %s",
    (dueDate) => {
      const task = boardTask({ ...db.tasks[0], dueDate }, "WEB");
      expect(task.dueDate).toBeNull();
      expect(dueState({ ...task, dueDate }, db.columns[0], "2026-12-04")).toBe(
        "neutral",
      );
    },
  );
  it("preserves a valid leap day", () => {
    expect(
      boardTask({ ...db.tasks[0], dueDate: "2028-02-29" }, "WEB").dueDate,
    ).toBe("2028-02-29");
  });
  it("uses the browser local calendar rather than a fixed time zone", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(2026, 11, 4, 23, 59));
      expect(boardToday()).toBe("2026-12-04");
      vi.setSystemTime(new Date(2026, 11, 5, 0, 1));
      expect(boardToday()).toBe("2026-12-05");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("TL-119 ordering mock contracts", () => {
  it("persists a neighbor-based move and returns the ordered list on reload", async () => {
    await moveBoardTask("task-1", "column-1", "task-5", "task-4");
    expect(
      (await loadBoard("website-redesign")).tasks
        .filter((task) => task.columnId === "column-1")
        .map((task) => task.id),
    ).toEqual(["task-4", "task-1", "task-5", "task-6"]);
  });
  it.each([
    { beforeId: "missing", afterId: null },
    { beforeId: "task-1", afterId: null },
    { beforeId: "task-7", afterId: null },
    { beforeId: "task-6", afterId: "task-4" },
    { beforeId: "task-5", afterId: null },
    { beforeId: null, afterId: "task-5" },
  ])(
    "rejects invalid or stale neighbors without changing any task: %j",
    async ({ beforeId, afterId }) => {
      const original = structuredClone(db.tasks);
      await expect(
        moveBoardTask("task-1", "column-1", beforeId, afterId),
      ).rejects.toMatchObject({ status: 400 });
      expect(db.tasks).toEqual(original);
    },
  );
  it("supports the start, end, and an empty destination", async () => {
    await moveBoardTask("task-1", "column-1", "task-4", null);
    await moveBoardTask("task-1", "column-1", null, "task-6");
    expect(
      (await loadBoard("website-redesign")).tasks
        .filter((task) => task.columnId === "column-1")
        .at(-1)?.id,
    ).toBe("task-1");
    db.columns.push({
      id: "empty",
      name: "Empty",
      projectId: "website-redesign",
      position: 4,
      isDone: false,
    });
    await moveBoardTask("task-1", "empty", null, null);
    expect(
      (await loadBoard("website-redesign")).tasks
        .filter((task) => task.columnId === "empty")
        .map((task) => task.id),
    ).toEqual(["task-1"]);
  });
  it("persists all column positions without changing identities or tasks", async () => {
    const tasks = structuredClone(db.tasks);
    await orderBoardColumns("website-redesign", [
      "column-3",
      "column-1",
      "column-0",
      "column-2",
    ]);
    const result = await loadBoard("website-redesign");
    expect(
      result.columns.map((column) => [column.id, column.position]),
    ).toEqual([
      ["column-3", 0],
      ["column-1", 1],
      ["column-0", 2],
      ["column-2", 3],
    ]);
    expect(db.tasks).toEqual(tasks);
  });
  it.each([
    { ids: [] },
    { ids: ["column-0"] },
    { ids: ["column-0", "column-1", "column-2", "column-2"] },
    { ids: ["foreign", "column-1", "column-2", "column-3"] },
  ])(
    "rejects incomplete/duplicate/foreign column IDs atomically: %j",
    async ({ ids: columnIds }) => {
      const original = structuredClone(db.columns);
      await expect(
        orderBoardColumns("website-redesign", columnIds),
      ).rejects.toMatchObject({ status: 400 });
      expect(db.columns).toEqual(original);
    },
  );
  it("rejects Viewer ordering even if called outside the UI", async () => {
    db.session.role = "Viewer";
    await expect(
      orderBoardColumns("website-redesign", [
        "column-3",
        "column-2",
        "column-1",
        "column-0",
      ]),
    ).rejects.toMatchObject({ status: 403 });
  });
  it("rejects archived project moves and ordering", async () => {
    db.projects[0].archived = true;
    await expect(
      moveBoardTask("task-1", "column-1", "task-4", null),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      orderBoardColumns("website-redesign", [
        "column-3",
        "column-2",
        "column-1",
        "column-0",
      ]),
    ).rejects.toMatchObject({ status: 403 });
  });
});
