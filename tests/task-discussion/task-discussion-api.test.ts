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
import { createApiClient } from "../../src/apis/client";
import { db, resetDb } from "../../src/apis/mocks/db";
import { handlers } from "../../src/apis/mocks/handlers";
import {
  createComment,
  deleteComment,
  editComment,
  loadTaskDiscussion,
} from "../../src/apis/task-discussion/taskDiscussionApi";
vi.mock("../../src/apis", async () => {
  const { createApiClient } = await import("../../src/apis/client");
  return {
    api: createApiClient({
      baseUrl: "http://localhost",
      fetch: (input, init) => globalThis.fetch(input, init),
    }),
    workspaceId: "atlas-studio",
  };
});
const server = setupServer(...handlers),
  client = createApiClient({
    baseUrl: "http://localhost",
    fetch: (input, init) => globalThis.fetch(input, init),
  });
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterAll(() => server.close());
beforeEach(() => resetDb());
afterEach(() => server.resetHandlers());
describe("TL-130 mock integration", () => {
  it("allows Viewers to create, edit and delete their own comments", async () => {
    db.session.role = "Viewer";
    const created = await createComment("task-1", "Hi @[Maya Khoury](maya)");
    expect(created.authorId).toBe("ali");
    expect((await editComment(created.id, "Updated")).body).toBe("Updated");
    await deleteComment(created.id);
    expect(db.comments.some((item) => item.id === created.id)).toBe(false);
  });
  it("rejects changing another person’s comment for Members and Viewers", async () => {
    for (const role of ["Member", "Viewer"] as const) {
      db.session.role = role;
      await expect(editComment("comment-1", "No")).rejects.toMatchObject({
        status: 403,
      });
      await expect(deleteComment("comment-1")).rejects.toMatchObject({
        status: 403,
      });
    }
  });
  it("rejects empty comments and mentions outside the project", async () => {
    await expect(createComment("task-1", " ")).rejects.toMatchObject({
      status: 400,
    });
    await expect(
      createComment("task-1", "@[Unknown](outsider)"),
    ).rejects.toMatchObject({ status: 400 });
  });
  it("stores attachment bytes separately and serves authenticated file responses", async () => {
    const body = new FormData();
    body.append(
      "file",
      new File(["%PDF-1.7"], "brief.pdf", { type: "application/pdf" }),
    );
    const result = await client.request(
      "/api/v1/tasks/{taskId}/attachments",
      "post",
      { params: { taskId: "task-1" }, body },
    );
    expect(result.data).toMatchObject({ name: "brief.pdf", size: 8 });
    const blob = await client.request(
      "/api/v1/attachments/{attachmentId}/file",
      "get",
      { params: { attachmentId: result.data.id }, responseType: "blob" },
    );
    expect(await blob.text()).toBe("%PDF-1.7");
    expect(
      (await loadTaskDiscussion("task-1")).activity.some((item) =>
        item.message.includes("brief.pdf"),
      ),
    ).toBe(true);
  });
  it("rejects Viewer uploads even when called outside the UI", async () => {
    db.session.role = "Viewer";
    const body = new FormData();
    body.append(
      "file",
      new File(["%PDF-1.7"], "brief.pdf", { type: "application/pdf" }),
    );
    await expect(
      client.request("/api/v1/tasks/{taskId}/attachments", "post", {
        params: { taskId: "task-1" },
        body,
      }),
    ).rejects.toMatchObject({ status: 403 });
  });
  it("validates file signatures in MSW too", async () => {
    const body = new FormData();
    body.append(
      "file",
      new File(["not a pdf"], "brief.pdf", { type: "application/pdf" }),
    );
    await expect(
      client.request("/api/v1/tasks/{taskId}/attachments", "post", {
        params: { taskId: "task-1" },
        body,
      }),
    ).rejects.toMatchObject({ status: 400 });
  });
  it("loads every page and isolates tasks", async () => {
    for (let i = 0; i < 102; i++)
      db.comments.push({
        id: "c-" + i,
        taskId: "task-1",
        authorId: "maya",
        body: "Many",
        createdAt: new Date().toISOString(),
      });
    expect((await loadTaskDiscussion("task-1")).comments).toHaveLength(103);
    expect((await loadTaskDiscussion("task-2")).comments).toHaveLength(0);
  });
  it("records task field changes in activity", async () => {
    await client.request("/api/v1/tasks/{taskId}", "patch", {
      params: { taskId: "task-1" },
      body: { title: "New title" },
    });
    expect(
      (await loadTaskDiscussion("task-1")).activity.some((item) =>
        item.message.includes("title"),
      ),
    ).toBe(true);
  });
});
