import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  it,
  vi,
} from "vitest";
import { api } from "../../src/apis";
import { db, resetDb } from "../../src/apis/mocks/db";
import { handlers } from "../../src/apis/mocks/handlers";
import { searchWorkspace as searchInWorkspace } from "../../src/apis/search/globalSearchApi";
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
const server = setupServer(...handlers);
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterAll(() => server.close());
beforeEach(() => {
  resetDb();
  api.setAccessToken(null);
});
afterEach(() => server.resetHandlers());
it("matches project names and keys case-insensitively", async () => {
  expect((await searchWorkspace("  WEBSITE  ")).projects).toEqual([
    { id: "website-redesign", name: "Website redesign", key: "WEB" },
  ]);
  expect((await searchWorkspace("web")).projects).toHaveLength(1);
});
it("matches task titles and references and includes each task's project", async () => {
  const result = await searchWorkspace("web-18");
  expect(result.tasks).toEqual([
    {
      id: "task-1",
      title: "Audit existing pages",
      reference: "WEB-18",
      projectId: "website-redesign",
      projectName: "Website redesign",
    },
  ]);
  expect((await searchWorkspace("audit")).tasks[0].reference).toBe("WEB-18");
});
it("limits groups without excluding an exact reference beyond the initial result limit", async () => {
  expect((await searchWorkspace("WEB")).tasks).toHaveLength(10);
  expect((await searchWorkspace("WEB-29")).tasks).toHaveLength(1);
});
it.each(["Member", "Viewer"] as const)(
  "allows %s to search their accessible projects",
  async (role) => {
    db.session.role = role;
    expect((await searchWorkspace("WEB-18")).tasks).toHaveLength(1);
  },
);
it("never returns another project's private names or tasks", async () => {
  db.projects.push({
    ...db.projects[0],
    id: "private",
    key: "SEC",
    name: "Secret roadmap",
    members: [db.members[1]],
  });
  db.tasks.push({
    ...db.tasks[0],
    id: "secret-task",
    projectId: "private",
    title: "Secret task",
    reference: "SEC-1",
  });
  expect(await searchWorkspace("secret")).toEqual({ projects: [], tasks: [] });
  db.session.userId = "maya";
  expect((await searchWorkspace("secret")).tasks[0].projectName).toBe(
    "Secret roadmap",
  );
});
it("excludes archived tasks and projects", async () => {
  db.tasks[0].archived = true;
  expect((await searchWorkspace("WEB-18")).tasks).toEqual([]);
  db.projects[0].archived = true;
  expect(await searchWorkspace("WEB")).toEqual({ projects: [], tasks: [] });
});
it.each(["", "   ", "x".repeat(101)])(
  "validates query %j on the mock server",
  async (q) => {
    await expect(
      api.request("/api/v1/workspaces/{workspaceId}/search", "get", {
        params: { workspaceId: "atlas-studio" },
        query: { q },
      }),
    ).rejects.toMatchObject({ status: 400 });
  },
);
it("rejects unknown workspaces and signed-out requests", async () => {
  await expect(
    api.request("/api/v1/workspaces/{workspaceId}/search", "get", {
      params: { workspaceId: "missing" },
      query: { q: "WEB" },
    }),
  ).rejects.toMatchObject({ status: 404 });
  db.session.active = false;
  await expect(searchWorkspace("WEB")).rejects.toMatchObject({ status: 401 });
});

it("rejects malformed search responses instead of rendering incomplete task links", async () => {
  server.use(
    http.get("*/api/v1/workspaces/:workspaceId/search", () =>
      HttpResponse.json({ data: { projects: [], tasks: [{ id: "broken" }] } }),
    ),
  );
  await expect(searchWorkspace("WEB")).rejects.toThrow(
    "The search response is invalid.",
  );
});

const searchWorkspace = (query: string) => searchInWorkspace(query, undefined, 'atlas-studio');

it('isolates search results to the requested workspace', async () => {
  db.workspaces.push({ ...db.workspaces[0], id: 'second-workspace', name: 'Second workspace' });
  db.projects.push({ ...db.projects[0], id: 'second-project', workspaceId: 'second-workspace', name: 'Second website' });
  expect((await searchWorkspace('website')).projects.map(project => project.id)).toEqual(['website-redesign']);
  expect((await searchInWorkspace('website', undefined, 'second-workspace')).projects.map(project => project.id)).toEqual(['second-project']);
});
