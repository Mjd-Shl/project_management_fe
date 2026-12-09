import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";
import { setupServer } from "msw/node";
import { handlers } from "../src/apis/mocks/handlers";
import { unimplementedApiHandler } from "../src/apis/mocks/fallback";
import { db, resetDb } from "../src/apis/mocks/db";

const server = setupServer(...handlers, unimplementedApiHandler);
const base = "http://localhost/api/v1";
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterAll(() => server.close());
beforeEach(() => resetDb());
afterEach(() => server.resetHandlers());

const request = (path: string, method = "GET", body?: unknown) =>
  fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

describe("workspace roles", () => {
  it("lists the seeded workspaces with the user's role in each", async () => {
    const payload = await (await request("/workspaces")).json();
    expect(payload.data).toEqual([
      { id: "atlas-studio", name: "Atlas Studio", role: "OWNER" },
      { id: "nimbus-field", name: "Nimbus Field", role: "MEMBER" },
    ]);
  });
  it("lets owners and admins rename, but not members or viewers", async () => {
    expect(
      (await request("/workspaces/atlas-studio", "PATCH", { name: "Atlas" }))
        .status,
    ).toBe(200);
    db.workspaces[0].role = "ADMIN";
    expect(
      (await request("/workspaces/atlas-studio", "PATCH", { name: "Atlas 2" }))
        .status,
    ).toBe(200);
    const denied = await request("/workspaces/nimbus-field", "PATCH", {
      name: "Mine now",
    });
    expect(denied.status).toBe(403);
    expect(await denied.json()).toMatchObject({
      error: { code: "FORBIDDEN" },
    });
    expect(db.workspaces[1].name).toBe("Nimbus Field");
  });
  it("lets only the owner delete a workspace", async () => {
    expect((await request("/workspaces/nimbus-field", "DELETE")).status).toBe(
      403,
    );
    db.workspaces[0].role = "ADMIN";
    expect((await request("/workspaces/atlas-studio", "DELETE")).status).toBe(
      403,
    );
    db.workspaces[0].role = "OWNER";
    expect((await request("/workspaces/atlas-studio", "DELETE")).status).toBe(
      204,
    );
  });
  it("only owners and admins can invite", async () => {
    const denied = await request("/workspaces/nimbus-field/invitations", "POST", {
      emails: ["sam@example.com"],
    });
    expect(denied.status).toBe(403);
  });
});

describe("workspace lifecycle", () => {
  it("creates a workspace with a readable id and OWNER role", async () => {
    const payload = await (
      await request("/workspaces", "POST", { name: "Field Notes" })
    ).json();
    expect(payload.data).toEqual({
      id: "field-notes",
      name: "Field Notes",
      role: "OWNER",
    });
    const second = await (
      await request("/workspaces", "POST", { name: "Field notes!!" })
    ).json();
    expect(second.data.id).toBe("field-notes-2");
    const conflict = await request("/workspaces", "POST", {
      name: "atlas studio",
    });
    expect(conflict.status).toBe(409);
  });
  it("starts a new workspace with no projects", async () => {
    const created = await (
      await request("/workspaces", "POST", { name: "Field Notes" })
    ).json();
    const projects = await (
      await request(`/workspaces/${created.data.id}/projects`)
    ).json();
    expect(projects.data).toEqual([]);
    expect(projects.meta.total).toBe(0);
  });
  it("deleting a workspace removes it and everything inside it", async () => {
    expect((await request("/workspaces/atlas-studio", "DELETE")).status).toBe(
      204,
    );
    expect((await request("/workspaces/atlas-studio")).status).toBe(404);
    expect((await request("/projects/website-redesign")).status).toBe(404);
    expect(db.projects).toHaveLength(0);
    expect(db.tasks).toHaveLength(0);
    expect(db.columns).toHaveLength(0);
    expect(db.comments).toHaveLength(0);
    expect(db.expenses).toHaveLength(0);
    expect(db.budgets).toHaveLength(0);
    const remaining = await (await request("/workspaces")).json();
    expect(remaining.data).toEqual([
      { id: "nimbus-field", name: "Nimbus Field", role: "MEMBER" },
    ]);
  });
  it("rejects a blank or too-long workspace name with field errors", async () => {
    for (const name of ["", "   ", "x".repeat(81)]) {
      const response = await request("/workspaces", "POST", { name });
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({
        error: { code: "VALIDATION", fields: { name: expect.any(Array) } },
      });
    }
  });
});

describe("invitations", () => {
  it("records unique invitations as MEMBER and echoes them back", async () => {
    const response = await request("/workspaces/atlas-studio/invitations", "POST", {
      emails: ["Sara@Example.com", "sara@example.com", "omar@example.com"],
    });
    expect(response.status).toBe(200);
    expect((await response.json()).data).toEqual({
      invited: ["sara@example.com", "omar@example.com"],
      role: "MEMBER",
    });
    expect(db.invitations).toEqual([
      { workspaceId: "atlas-studio", email: "sara@example.com", role: "MEMBER" },
      { workspaceId: "atlas-studio", email: "omar@example.com", role: "MEMBER" },
    ]);
  });
  it("rejects invalid or empty email lists", async () => {
    for (const emails of [[], ["not-an-email"], undefined]) {
      const response = await request(
        "/workspaces/atlas-studio/invitations",
        "POST",
        emails === undefined ? {} : { emails },
      );
      expect(response.status).toBe(400);
    }
  });
});
