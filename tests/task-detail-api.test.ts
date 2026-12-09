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
import { setupServer } from "msw/node";
import { handlers } from "../src/apis/mocks/handlers";
import { db, resetDb } from "../src/apis/mocks/db";
import {
  patchTask,
  archiveTask,
  createWorkspaceLabel,
  loadWorkspaceLabels,
} from "../src/services/taskDetailApi";
import { loadBoard } from "../src/services/boardApi";
vi.mock("../src/apis", async () => {
  const { createApiClient } = await import("../src/apis/client");
  return {
    api: createApiClient({
      baseUrl: "http://localhost",
      fetch: (input, init) => globalThis.fetch(input, init),
    }),
    workspaceId: "atlas-studio",
  };
});
const server = setupServer(...handlers);
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterAll(() => server.close());
beforeEach(() => resetDb());
afterEach(() => server.resetHandlers());
describe("TL-122 task detail mock integration", () => {
  it("preserves unrelated metadata during partial updates", async () => {
    const before = structuredClone(db.tasks[0]);
    await patchTask("task-1", { title: "Changed" }, "WEB");
    expect(db.tasks[0]).toEqual({ ...before, title: "Changed" });
  });
  it("rejects empty, invalid date, foreign assignee and unknown label updates", async () => {
    for (const patch of [
      {},
      { dueDate: "2026-02-31" },
      { assigneeIds: ["outsider"] },
      { labels: ["Unknown"] },
    ])
      await expect(patchTask("task-1", patch, "WEB")).rejects.toMatchObject({
        status: 400,
      });
  });
  it("rejects duplicate checklist identifiers", async () => {
    await expect(
      patchTask(
        "task-1",
        {
          checklist: [
            { id: "same", text: "One", done: false },
            { id: "same", text: "Two", done: false },
          ],
        },
        "WEB",
      ),
    ).rejects.toMatchObject({ status: 400 });
  });
  it("deduplicates workspace labels and resets them with the fixture", async () => {
    const first = await createWorkspaceLabel("atlas-studio", " Accessibility ");
    const second = await createWorkspaceLabel("atlas-studio", "accessibility");
    expect(second.id).toBe(first.id);
    expect(
      (await loadWorkspaceLabels("atlas-studio")).filter(
        (label) => label.id === first.id,
      ),
    ).toHaveLength(1);
    resetDb();
    expect(
      (await loadWorkspaceLabels("atlas-studio")).some(
        (label) => label.id === first.id,
      ),
    ).toBe(false);
  });
  it("archives rather than deletes, excludes the task on reload and prevents later edits", async () => {
    await archiveTask("task-1");
    expect(db.tasks.find((task) => task.id === "task-1")?.archived).toBe(true);
    expect(
      (await loadBoard("website-redesign")).tasks.some(
        (task) => task.id === "task-1",
      ),
    ).toBe(false);
    await expect(
      patchTask("task-1", { title: "No" }, "WEB"),
    ).rejects.toMatchObject({ status: 404 });
  });
  it("enforces Viewer restrictions on writes beyond the UI", async () => {
    db.session.role = "Viewer";
    await expect(
      patchTask("task-1", { title: "No" }, "WEB"),
    ).rejects.toMatchObject({ status: 403 });
    await expect(archiveTask("task-1")).rejects.toMatchObject({ status: 403 });
    await expect(
      createWorkspaceLabel("atlas-studio", "No"),
    ).rejects.toMatchObject({ status: 403 });
  });
  it("keeps archived projects read-only", async () => {
    db.projects[0].archived = true;
    await expect(
      patchTask("task-1", { title: "No" }, "WEB"),
    ).rejects.toMatchObject({ status: 403 });
    await expect(archiveTask("task-1")).rejects.toMatchObject({ status: 403 });
  });
});
