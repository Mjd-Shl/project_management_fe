import { setupServer } from "msw/node";
import { readFileSync } from "node:fs";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";
import { parse } from "yaml";
import { createApiClient } from "../../src/apis/client";
import { db, resetDb } from "../../src/apis/mocks/db";
import { unimplementedApiHandler } from "../../src/apis/mocks/fallback";
import { handlers } from "../../src/apis/mocks/handlers";
import type { components } from "../../src/types/api/schema";
const contract = parse(
  readFileSync(new URL("../../openapi.yaml", import.meta.url), "utf8"),
) as { paths: Record<string, Record<string, unknown>> };
const server = setupServer(...handlers, unimplementedApiHandler);
const base = "http://localhost/api/v1";
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterAll(() => server.close());
beforeEach(() => resetDb());
afterEach(() => server.resetHandlers());
const project = {
  name: "Client portal",
  key: "PORT",
  color: "#6965db",
  description: "Client hub",
  memberIds: ["ali"],
};
const task = {
  title: "Review launch",
  description: "Review",
  columnId: "column-0",
  assigneeId: "ali",
  dueDate: null,
};
const column = { name: "QA", position: 4, isDone: false };
const expense = { note: "Hosting", amountCents: 100, spentOn: "2026-12-01" };
const budget = { amount: 20000, currency: "USD" };
const request = (path: string, method = "GET", body?: unknown) =>
  fetch(base + path, {
    method,
    headers:
      body instanceof FormData ? {} : { "Content-Type": "application/json" },
    body:
      method === "GET" || body === undefined
        ? undefined
        : body instanceof FormData
          ? body
          : JSON.stringify(body),
  });
const workspace = "/workspaces/atlas-studio";
const projectPath = "/projects/website-redesign";
const receiptBody = new FormData();
receiptBody.append(
  "file",
  new File(["%PDF-1.7"], "receipt.pdf", { type: "application/pdf" }),
);
const attachmentBody = new FormData();
attachmentBody.append(
  "file",
  new File(["%PDF-1.7"], "brief.pdf", { type: "application/pdf" }),
);
const fixtures: {
  method: string;
  expectedStatus?: number;
  path: string;
  body?: unknown;
  setup?: () => void;
}[] = [
  {
    method: "POST",
    path: "/auth/login",
    body: { email: "ali@atlas.studio", password: "demo" },
  },
  { method: "POST", path: "/auth/refresh" },
  { method: "POST", path: "/auth/logout" },
  { method: "GET", path: "/me" },
  {
    method: "PATCH",
    path: "/comments/comment-1",
    body: { body: "Updated" },
    setup: () => {
      db.session.userId = "maya";
    },
  },
  {
    method: "DELETE",
    path: "/comments/comment-1",
    setup: () => {
      db.session.userId = "maya";
    },
  },
  { method: "GET", path: "/tasks/task-1/activity" },
  { method: "GET", path: "/tasks/task-1/attachments" },
  { method: "POST", path: "/tasks/task-1/attachments", body: attachmentBody },
  {
    method: "GET",
    path: "/attachments/attachment-1/file",
    setup: () => {
      db.attachments.push({
        id: "attachment-1",
        taskId: "task-1",
        name: "brief.pdf",
        mimeType: "application/pdf",
        size: 8,
        createdAt: new Date().toISOString(),
        createdById: "ali",
      });
      db.attachmentFiles.set("attachment-1", {
        bytes: Array.from(new TextEncoder().encode("%PDF-1.7")),
        mimeType: "application/pdf",
      });
    },
  },

  { method: "GET", path: "/workspaces" },
  { method: "POST", path: "/workspaces", body: { name: "Field Notes" } },
  { method: "GET", path: workspace },
  { method: "PATCH", path: workspace, body: { name: "Atlas Studio Co" } },
  { method: "DELETE", path: workspace },
  { method: "GET", path: workspace + "/members" },
  {
    method: "POST",
    path: workspace + "/invitations",
    body: { email: "sara@atlas.studio", role: "MEMBER" },
    expectedStatus: 201,
  },
  { method: "GET", path: workspace + "/projects" },
  { method: "GET", path: workspace + "/search?q=WEB-18" },
  { method: "POST", path: workspace + "/projects", body: project },
  { method: "GET", path: projectPath },
  { method: "PATCH", path: projectPath, body: project },
  { method: "POST", path: projectPath + "/archive" },
  { method: "POST", path: projectPath + "/restore" },
  { method: "GET", path: projectPath + "/columns" },
  { method: "POST", path: projectPath + "/columns", body: column },
  { method: "PATCH", path: "/columns/column-0", body: column },
  {
    method: "PATCH",
    path: projectPath + "/columns/order",
    body: { columnIds: ["column-3", "column-2", "column-1", "column-0"] },
  },
  {
    method: "DELETE",
    path: "/columns/empty",
    setup: () => {
      db.columns.push({
        ...column,
        id: "empty",
        projectId: "website-redesign",
      });
    },
  },
  { method: "GET", path: projectPath + "/tasks" },
  { method: "POST", path: projectPath + "/tasks", body: task },
  { method: "PATCH", path: "/tasks/task-1", body: task },
  { method: "DELETE", path: "/tasks/task-1" },
  {
    method: "POST",
    path: "/tasks/task-1/move",
    body: { columnId: "column-3" },
  },
  { method: "GET", path: "/tasks/task-1/comments" },
  {
    method: "POST",
    path: "/tasks/task-1/comments",
    body: { body: "Ready for review." },
  },
  { method: "POST", path: "/expenses/expense-1/receipt", body: receiptBody },
  {
    method: "GET",
    path: "/expenses/expense-1/receipt",
    setup: () => {
      const bytes = new TextEncoder().encode("%PDF-1.7");
      db.receiptFiles.set("expense-1", { bytes, mimeType: "application/pdf" });
      db.expenses[0].receipt = {
        name: "receipt.pdf",
        mimeType: "application/pdf",
        size: bytes.length,
      };
    },
  },
  { method: "GET", path: projectPath + "/expenses.csv", setup: () => { db.session.role = "Owner"; } },
  { method: "POST", path: "/expenses/expense-1/approve", setup: () => { db.session.role = "Owner"; } },
  { method: "POST", path: "/expenses/expense-1/reject", body: { reason: "Duplicate expense" }, setup: () => { db.session.role = "Admin"; } },
  { method: "GET", path: projectPath + "/expenses" },
  { method: "POST", path: projectPath + "/expenses", body: expense },
  { method: "PATCH", path: "/expenses/expense-1", body: expense },
  { method: "DELETE", path: "/expenses/expense-1" },
  { method: "GET", path: projectPath + "/budget" },
  { method: "PUT", path: projectPath + "/budget", body: budget },
  { method: "GET", path: workspace + "/labels" },
  {
    method: "POST",
    path: workspace + "/labels",
    body: { name: "Accessibility" },
  },
  { method: "POST", path: "/tasks/task-1/archive", expectedStatus: 200 },
];

describe("contract operation coverage", () => {
  it("has one explicit MSW handler for every contract operation, without extras", () => {
    const expected = Object.entries(contract.paths)
      .flatMap(([path, methods]) =>
        Object.keys(methods)
          .filter((method) =>
            [
              "get",
              "post",
              "put",
              "patch",
              "delete",
              "head",
              "options",
              "trace",
            ].includes(method),
          )
          .map((method) => `${method.toUpperCase()} ${path}`),
      )
      .sort();
    const actual = handlers
      .map(
        (handler) =>
          `${handler.info.method} ${String(handler.info.path)
            .replace(/^\*/, "")
            .replace(/:(\w+)/g, "{$1}")}`,
      )
      .sort();
    expect(actual).toEqual(expected);
    expect(new Set(actual).size).toBe(actual.length);
    expect(fixtures).toHaveLength(expected.length);
  });
  for (const fixture of fixtures) {
    it(`${fixture.method} ${fixture.path} returns its own response shape`, async () => {
      fixture.setup?.();
      const response = await request(
        fixture.path,
        fixture.method,
        fixture.body,
      );
      expect(response.status).toBe(
        fixture.expectedStatus ??
          (fixture.method === "DELETE" ||
          fixture.path.endsWith("/columns/order") ||
          /\/(archive|restore|logout)$/.test(fixture.path)
            ? 204
            : 200),
      );
      if (response.status === 204) {
        expect(await response.text()).toBe("");
        return;
      }
      if (
        fixture.method === "GET" &&
        (fixture.path.endsWith("/receipt") || fixture.path.endsWith("/file"))
      ) {
        expect(response.headers.get("Content-Type")).toBe("application/pdf");
        expect(await response.text()).toBe("%PDF-1.7");
        return;
      }
      if (fixture.path.endsWith("/expenses.csv")) {
        expect(response.headers.get("Content-Type")).toContain("text/csv");
        expect(await response.text()).toContain('"Date","Category","Amount","Currency","Status","Logged by","Approved by","Note"');
        return;
      }
      const payload = await response.json();
      expect(payload).toHaveProperty("data");
      if (Array.isArray(payload.data)) {
        expect(payload.meta).toMatchObject({
          page: 1,
          perPage: 20,
          total: expect.any(Number),
          totalPages: expect.any(Number),
        });
        if (fixture.path.endsWith("/comments"))
          expect(payload.data[0]).toHaveProperty("body");
        if (fixture.path.endsWith("/tasks"))
          expect(payload.data[0]).toHaveProperty("columnId");
      } else expect(payload.data).toBeTypeOf("object");
    });
  }
});

describe("real refusals and validation", () => {
  it("prevents task and column writes in archived projects", async () => {
    db.projects[0].archived = true;
    expect((await request(projectPath + "/tasks", "POST", task)).status).toBe(403);
    expect((await request("/tasks/task-1", "DELETE")).status).toBe(403);
    expect((await request(projectPath + "/columns", "POST", column)).status).toBe(403);
    expect((await request("/columns/column-0", "PATCH", column)).status).toBe(403);
    expect((await request("/columns/column-0", "DELETE")).status).toBe(403);
  });

  it("requires project membership for both single and multiple assignees", async () => {
    db.projects[0].members = db.members.filter((member) => member.id !== "omar");
    const input = { ...task, assigneeId: "omar" };
    expect((await request(projectPath + "/tasks", "POST", input)).status).toBe(400);
    for (const patch of [{ assigneeId: "omar" }, { assigneeIds: ["omar"] }]) {
      expect((await request("/tasks/task-1", "PATCH", patch)).status).toBe(400);
    }
  });

  it("returns a loud typed 500 for an unimplemented API call", async () => {
    const response = await request("/tasks/task-1/missing-operation");
    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({
      error: { code: "MOCK_NOT_IMPLEMENTED" },
    });
  });
  it.each([
    null,
    [],
    {},
    { email: 123, password: "demo" },
    { email: "invalid", password: "" },
  ])("rejects invalid login input %j with 400", async (input) => {
    const response = await request("/auth/login", "POST", input);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: { code: "VALIDATION", fields: expect.any(Object) },
    });
  });
  it("rejects malformed login JSON with a typed 400", async () => {
    const response = await fetch(base + "/auth/login", {
      method: "POST",
      body: "{",
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: { code: "VALIDATION" },
    });
  });
  it("runs the actual 401 -> refresh -> retry flow against MSW", async () => {
    const api = createApiClient({ baseUrl: "http://localhost" });
    api.setAccessToken("expired");
    const result = await api.request("/api/v1/me", "get", {});
    expect(result.data.id).toBe("ali");
  });
  it("logout invalidates refresh and protected resources until login", async () => {
    await request("/auth/logout", "POST");
    expect((await request("/auth/refresh", "POST")).status).toBe(401);
    for (const fixture of fixtures.filter(
      (f) => !f.path.startsWith("/auth/"),
    )) {
      expect(
        (await request(fixture.path, fixture.method, fixture.body)).status,
      ).toBe(401);
    }
    expect(
      (
        await request("/auth/login", "POST", {
          email: "ali@atlas.studio",
          password: "demo",
        })
      ).status,
    ).toBe(200);
    expect((await request("/me")).status).toBe(200);
  });
  it.each([
    ["/workspaces/missing", "GET"],
    ["/workspaces/missing", "PATCH"],
    ["/workspaces/missing", "DELETE"],
    ["/workspaces/missing/invitations", "POST"],
    ["/workspaces/missing/members", "GET"],
    ["/workspaces/missing/projects", "GET"],
    ["/workspaces/missing/projects", "POST"],
    ["/projects/missing", "GET"],
    ["/projects/missing", "PATCH"],
    ["/projects/missing/archive", "POST"],
    ["/projects/missing/restore", "POST"],
    ["/projects/missing/columns", "GET"],
    ["/projects/missing/columns", "POST"],
    ["/columns/missing", "PATCH"],
    ["/columns/missing", "DELETE"],
    ["/projects/missing/tasks", "GET"],
    ["/projects/missing/tasks", "POST"],
    ["/tasks/missing", "PATCH"],
    ["/tasks/missing", "DELETE"],
    ["/tasks/missing/move", "POST"],
    ["/tasks/missing/comments", "GET"],
    ["/tasks/missing/comments", "POST"],
    ["/projects/missing/expenses", "GET"],
    ["/projects/missing/expenses", "POST"],
    ["/expenses/missing", "PATCH"],
    ["/expenses/missing", "DELETE"],
    ["/projects/missing/budget", "GET"],
    ["/projects/missing/budget", "PUT"],
  ])("%s %s returns a real 404", async (path, method) => {
    const response = await request(path, method, {});
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
  });
  it.each(
    fixtures.filter((f) => f.body !== undefined && !f.path.endsWith("/login")),
  )("rejects invalid input for $method $path", async (fixture) => {
    fixture.setup?.();
    const response = await request(fixture.path, fixture.method, {});
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: { code: "VALIDATION" },
    });
  });
  it.each([1.5, -1])("refuses invalid column position %s", async (position) => {
    expect(
      (await request(projectPath + "/columns", "POST", { ...column, position }))
        .status,
    ).toBe(400);
    expect(
      (await request("/columns/column-0", "PATCH", { ...column, position }))
        .status,
    ).toBe(400);
  });
  it("refuses deleting a column that still contains tasks with 409", async () => {
    const response = await request("/columns/column-0", "DELETE");
    expect(response.status).toBe(409);
    expect(db.columns.some((c) => c.id === "column-0")).toBe(true);
    expect(db.tasks.filter((t) => t.columnId === "column-0")).toHaveLength(3);
  });
  it("refuses duplicate project keys with 409", async () => {
    const response = await request(workspace + "/projects", "POST", {
      ...project,
      key: "WEB",
    });
    expect(response.status).toBe(409);
  });
  it("allows updating a project with a legacy key without changing the key", async () => {
    db.projects[0].key = "old_123";
    const response = await request(projectPath, "PATCH", {
      ...project,
      key: "old_123",
      name: "Updated client portal",
    });
    expect(response.status).toBe(200);
    expect((await response.json()).data).toMatchObject({
      key: "old_123",
      name: "Updated client portal",
    });
  });
  it("rejects unknown project members, task assignees and target columns", async () => {
    expect(
      (
        await request(workspace + "/projects", "POST", {
          ...project,
          memberIds: ["missing"],
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await request(projectPath + "/tasks", "POST", {
          ...task,
          assigneeId: "missing",
        })
      ).status,
    ).toBe(400);
    expect(
      (await request("/tasks/task-1/move", "POST", { columnId: "missing" }))
        .status,
    ).toBe(400);
  });
  it("rejects negative expense and budget amounts with server field errors", async () => {
    for (const [path, method, input] of [
      [projectPath + "/expenses", "POST", expense],
      [projectPath + "/budget", "PUT", budget],
    ] as const) {
      const response = await request(path, method, {
        ...input,
        [path.endsWith("/expenses") ? "amountCents" : "amount"]: -1,
      });
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({
        error: {
          fields: {
            [path.endsWith("/expenses") ? "amountCents" : "amount"]:
              expect.any(Array),
          },
        },
      });
    }
  });
});

describe("pagination, relationships and derived state", () => {
  it("paginates and filters tasks instead of returning the full seed", async () => {
    const response = await request(
      projectPath + "/tasks?page=2&perPage=2&assigneeId=ali",
    );
    const payload = await response.json();
    expect(payload.meta).toEqual({
      page: 2,
      perPage: 2,
      total: 4,
      totalPages: 2,
    });
    expect(
      payload.data.map((t: components["schemas"]["Task"]) => t.id),
    ).toEqual(["task-7", "task-10"]);
    expect(
      (
        await (
          await request(projectPath + "/tasks?columnId=column-0&search=Audit")
        ).json()
      ).data,
    ).toHaveLength(1);
    expect(
      (await (await request(projectPath + "/tasks?page=99")).json()).data,
    ).toEqual([]);
  });
  it.each(["page=0", "page=1.5", "perPage=101", "perPage=bad"])(
    "rejects invalid pagination %s",
    async (query) => {
      expect((await request(projectPath + "/tasks?" + query)).status).toBe(400);
    },
  );
  it("filters archived projects and persists archive/restore", async () => {
    await request(projectPath + "/archive", "POST");
    expect(
      (await (await request(workspace + "/projects?archived=false")).json())
        .data,
    ).toEqual([]);
    expect(
      (await (await request(workspace + "/projects?archived=true")).json())
        .data,
    ).toHaveLength(1);
    await request(projectPath + "/restore", "POST");
    expect((await (await request(projectPath)).json()).data.archived).toBe(
      false,
    );
    expect((await request(workspace + "/projects?archived=bad")).status).toBe(
      400,
    );
  });
  it("computes project counts and progress on task create, move and delete", async () => {
    const getProject = async () =>
      (await (await request(projectPath)).json()).data;
    expect(await getProject()).toMatchObject({
      openTaskCount: 9,
      progress: 25,
    });
    await request("/tasks/task-1/move", "POST", { columnId: "column-3" });
    expect(await getProject()).toMatchObject({
      openTaskCount: 8,
      progress: 33,
    });
    const created = (
      await (await request(projectPath + "/tasks", "POST", task)).json()
    ).data;
    expect(await getProject()).toMatchObject({
      openTaskCount: 9,
      progress: 31,
    });
    await request("/tasks/" + created.id, "DELETE");
    expect(await getProject()).toMatchObject({
      openTaskCount: 8,
      progress: 33,
    });
    await request("/tasks/task-1", "DELETE");
    expect(await getProject()).toMatchObject({
      openTaskCount: 8,
      progress: 27,
    });
  });
  it("recomputes progress when a column changes its done status", async () => {
    await request("/columns/column-0", "PATCH", { ...column, isDone: true });
    expect((await (await request(projectPath)).json()).data).toMatchObject({
      openTaskCount: 6,
      progress: 50,
    });
  });
  it("creates comments independently of tasks and removes them with their task", async () => {
    await request("/tasks/task-1/comments", "POST", { body: "Reviewed." });
    const result = await (await request("/tasks/task-1/comments")).json();
    expect(result.data).toHaveLength(2);
    expect(result.data[1]).toMatchObject({
      body: "Reviewed.",
      authorId: "ali",
    });
    expect(result.data[1]).not.toHaveProperty("columnId");
    await request("/tasks/task-1", "DELETE");
    expect(db.comments.filter((c) => c.taskId === "task-1")).toEqual([]);
  });
  it("does not move tasks into another project", async () => {
    db.columns.push({ ...column, id: "other", projectId: "other-project" });
    expect(
      (await request("/tasks/task-1/move", "POST", { columnId: "other" }))
        .status,
    ).toBe(400);
    expect(db.tasks[0].columnId).toBe("column-0");
  });
  it("persists financial updates and resets the db without changing its shared reference", async () => {
    await request(projectPath + "/budget", "PUT", budget);
    expect(
      (await (await request(projectPath + "/budget")).json()).data.amount,
    ).toBe(20000);
    const id = (
      await (await request(projectPath + "/expenses", "POST", expense)).json()
    ).data.id;
    await request("/expenses/" + id, "PATCH", { ...expense, amountCents: 150 });
    expect(db.expenses.find((e) => e.id === id)?.amountCents).toBe(150);
    await request("/expenses/" + id, "DELETE");
    expect(db.expenses.some((e) => e.id === id)).toBe(false);
    const reference = db;
    resetDb();
    expect(db).toBe(reference);
    expect(db.budgets[0].amount).toBe(1500000);
  });
});
