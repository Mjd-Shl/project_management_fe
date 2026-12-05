// @vitest-environment jsdom
import { resetWorkspace } from "../src/services/workspaceStore";
import { createDesignWorkspace } from "../src/apis/mocks/designData";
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
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter, MemoryRouter, Route, Routes } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import BoardPage from "../src/pages/project/BoardPage";
import App from "../src/App";
import { TooltipProvider } from "../src/components/ui/Tooltip";
import { Toast } from "../src/components/ui/Toast";
import { handlers } from "../src/apis/mocks/handlers";
import { db, resetDb } from "../src/apis/mocks/db";
import { useBoard } from "../src/services/useBoard";
import { boardToday } from "../src/services/boardApi";
import type { components } from "../src/apis/prototype-schema";

vi.mock("../src/services/authSession", () => ({
  useSession: () => ({
    status: "authenticated",
    user: { id: "ali", name: "Ali" },
  }),
  restoreSession: vi.fn(),
  logout: vi.fn(),
  login: vi.fn(),
  signup: vi.fn(),
  publicAuthRequest: vi.fn(),
}));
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
let requests: Request[] = [];
function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
function show(path = "/projects/website-redesign/board") {
  return {
    user: userEvent.setup(),
    ...render(
      <TooltipProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/projects/:projectId/board" element={<BoardPage />} />
          </Routes>
        </MemoryRouter>
        <Toast />
      </TooltipProvider>,
    ),
  };
}
async function ready() {
  return screen.findByRole("region", { name: "Project board" });
}
const writes = () => requests.filter((request) => request.method !== "GET");
async function columnAction(
  user: ReturnType<typeof userEvent.setup>,
  column: string,
  action: string,
) {
  await user.click(
    screen.getByRole("button", { name: `Actions for ${column}` }),
  );
  await user.click(await screen.findByRole("menuitem", { name: action }));
}
beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
  server.events.on("request:start", ({ request }) => {
    requests.push(request);
  });
  if (!Element.prototype.hasPointerCapture)
    Element.prototype.hasPointerCapture = () => false;
  if (!Element.prototype.setPointerCapture)
    Element.prototype.setPointerCapture = () => {};
  if (!Element.prototype.releasePointerCapture)
    Element.prototype.releasePointerCapture = () => {};
  if (!Element.prototype.scrollIntoView)
    Element.prototype.scrollIntoView = () => {};
});
afterAll(() => server.close());
beforeEach(() => {
  resetDb();
  requests = [];
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});

describe("TL-112 board cards and permissions", () => {
  it("opens the board through the original Projects page", async () => {
    resetWorkspace(createDesignWorkspace());
    window.history.replaceState({}, "", "/w/atlas-studio/projects");
    const user = userEvent.setup();
    render(
      <BrowserRouter>
        <App />
      </BrowserRouter>,
    );
    await user.click(
      await screen.findByRole("link", { name: "Website redesign" }),
    );
    await ready();
    expect(window.location.pathname).toBe("/projects/website-redesign/board");
    expect(
      screen.getByRole("heading", { level: 1, name: "Website redesign" }),
    ).toBeTruthy();
  });
  it("offers a retry when the initial board request fails", async () => {
    server.use(
      http.get("*/api/v1/workspaces/:workspaceId/projects", () =>
        HttpResponse.json(
          { error: { code: "UNAVAILABLE", message: "Board unavailable." } },
          { status: 503 },
        ),
      ),
    );
    const { user } = show();
    expect(await screen.findByText("Board unavailable.")).toBeTruthy();
    server.resetHandlers();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    await ready();
    expect(screen.getAllByRole("article")).toHaveLength(12);
  });
  it("renders references, priorities, labels, assignees and checklist progress", async () => {
    show();
    await ready();
    const card = screen.getByRole("article", {
      name: "WEB-18: Audit existing pages",
    });
    expect(within(card).getByText("High")).toBeTruthy();
    expect(within(card).getByText("Design")).toBeTruthy();
    expect(
      within(card).getByRole("group", { name: "Team members" }),
    ).toBeTruthy();
    expect(
      within(card)
        .getByRole("progressbar", { name: "WEB-18 checklist" })
        .getAttribute("aria-valuenow"),
    ).toBe("1");
    expect(document.title).toBe("Website redesign · Board · Taskline");
  });
  it("marks today separately from overdue and does not mark Done cards overdue", async () => {
    const today = boardToday();
    db.tasks[0].dueDate = "2000-01-01";
    db.tasks[1].dueDate = today;
    db.tasks[9].dueDate = "2000-01-01";
    show();
    await ready();
    expect(
      within(screen.getByRole("article", { name: /WEB-18:/ })).getByLabelText(
        /Overdue:/,
      ).className,
    ).toContain("text-negative");
    expect(
      within(screen.getByRole("article", { name: /WEB-19:/ })).getByLabelText(
        /Due today:/,
      ).className,
    ).toContain("text-warning");
    expect(
      within(screen.getByRole("article", { name: /WEB-27:/ })).queryByLabelText(
        /Overdue:/,
      ),
    ).toBeNull();
  });
  it("contains overflow inside a constrained board viewport", async () => {
    show();
    await ready();
    expect(screen.getByTestId("board-shell").className).toContain("h-dvh");
    expect(screen.getByTestId("board-shell").className).toContain(
      "overflow-hidden",
    );
    expect(screen.getByTestId("board-scroll").className).toContain(
      "overflow-auto",
    );
    expect(screen.getByTestId("board-scroll").className).toContain("min-w-0");
  });
  it("renders a Viewer without add, rename, delete, move or drag controls", async () => {
    db.session.role = "Viewer";
    show();
    await ready();
    expect(screen.getAllByRole("article")).toHaveLength(12);
    expect(screen.queryByRole("button", { name: "Add column" })).toBeNull();
    expect(screen.queryByRole("textbox", { name: /Add a task/ })).toBeNull();
    expect(
      screen.queryByRole("button", { name: /Actions for|Move WEB/ }),
    ).toBeNull();
    expect(
      screen
        .getAllByRole("article")
        .every((card) => !card.hasAttribute("draggable")),
    ).toBe(true);
    fireEvent.drop(screen.getByRole("region", { name: "In progress" }), {
      dataTransfer: { getData: () => "task-1" },
    });
    expect(writes()).toHaveLength(0);
    expect(db.tasks.find((task) => task.id === "task-1")?.columnId).toBe(
      "column-0",
    );
  });
  it("keeps archived projects read-only", async () => {
    db.projects[0].archived = true;
    show();
    await ready();
    expect(
      screen.getByText("This project is archived. The board is read-only."),
    ).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: /Add a task/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Actions for/ })).toBeNull();
  });
});

describe("optimistic task creation and moves", () => {
  it("provides a working Enter-to-add input in every column, including Done", async () => {
    const { user } = show();
    await ready();
    for (const [index, name] of [
      "Backlog",
      "In progress",
      "Review",
      "Done",
    ].entries()) {
      await user.type(
        screen.getByRole("textbox", { name: `Add a task to ${name}` }),
        `Task for ${name}{Enter}`,
      );
      const card = await screen.findByRole("article", {
        name: `WEB-${30 + index}: Task for ${name}`,
      });
      expect(
        within(screen.getByRole("region", { name })).getByRole("article", {
          name: `WEB-${30 + index}: Task for ${name}`,
        }),
      ).toBe(card);
      expect(
        db.tasks.find((task) => task.title === `Task for ${name}`)?.columnId,
      ).toBe(`column-${index}`);
    }
  });
  it("preserves a newer input draft when an earlier task request fails", async () => {
    const release = deferred();
    server.use(
      http.post("*/api/v1/projects/:projectId/tasks", async () => {
        await release.promise;
        return HttpResponse.json(
          { error: { code: "UNAVAILABLE", message: "Earlier task failed." } },
          { status: 503 },
        );
      }),
    );
    const { user } = show();
    await ready();
    const input = screen.getByRole("textbox", {
      name: "Add a task to Backlog",
    });
    await user.type(input, "Earlier task{Enter}");
    await screen.findByRole("article", { name: "WEB-…: Earlier task" });
    await user.type(input, "New draft");
    release.resolve();
    await screen.findByText("Earlier task failed.");
    expect((input as HTMLInputElement).value).toBe("New draft");
    expect(screen.queryByRole("article", { name: /Earlier task/ })).toBeNull();
  });
  it("ignores repeated Enter submissions during validation without reporting a false empty-title error", async () => {
    const release = deferred();
    server.use(
      http.post("*/api/v1/projects/:projectId/tasks", async ({ request }) => {
        const input =
          (await request.json()) as components["schemas"]["TaskInput"];
        await release.promise;
        return HttpResponse.json({
          data: {
            ...input,
            id: "saved-once",
            projectId: "website-redesign",
            reference: "WEB-99",
          },
        });
      }),
    );
    const { user } = show();
    await ready();
    await user.type(
      screen.getByRole("textbox", { name: "Add a task to Backlog" }),
      "Create once",
    );
    const form = screen.getByRole("form", { name: "Add task to Backlog" });
    fireEvent.submit(form);
    fireEvent.submit(form);
    await screen.findByRole("article", { name: "WEB-…: Create once" });
    release.resolve();
    await screen.findByRole("article", { name: "WEB-99: Create once" });
    expect(writes()).toHaveLength(1);
    expect(screen.queryByText("Enter a task title.")).toBeNull();
  });
  it("rolls back only the failed task when concurrent creations settle out of order", async () => {
    const rejected = deferred(),
      accepted = deferred();
    server.use(
      http.post("*/api/v1/projects/:projectId/tasks", async ({ request }) => {
        const input =
          (await request.json()) as components["schemas"]["TaskInput"];
        if (input.title === "Rejected task") {
          await rejected.promise;
          return HttpResponse.json(
            { error: { code: "UNAVAILABLE", message: "Rejected creation." } },
            { status: 503 },
          );
        }
        await accepted.promise;
        return HttpResponse.json({
          data: {
            ...input,
            id: "accepted-task",
            projectId: "website-redesign",
            reference: "WEB-99",
          },
        });
      }),
    );
    const { user } = show();
    await ready();
    const input = screen.getByRole("textbox", {
      name: "Add a task to Backlog",
    });
    await user.type(input, "Rejected task{Enter}");
    await screen.findByRole("article", { name: "WEB-…: Rejected task" });
    await user.type(input, "Accepted task{Enter}");
    await screen.findByRole("article", { name: "WEB-…: Accepted task" });
    accepted.resolve();
    await screen.findByRole("article", { name: "WEB-99: Accepted task" });
    rejected.resolve();
    await screen.findByText("Rejected creation.");
    expect(screen.queryByRole("article", { name: /Rejected task/ })).toBeNull();
    expect(
      screen.getByRole("article", { name: "WEB-99: Accepted task" }),
    ).toBeTruthy();
  });
  it("does not publish a late task response into a newly selected project", async () => {
    db.projects.push({
      ...db.projects[0],
      id: "another",
      key: "APP",
      name: "Another project",
    });
    db.columns.push({
      id: "another-column",
      projectId: "another",
      name: "Other backlog",
      position: 0,
      isDone: false,
    });
    const release = deferred();
    server.use(
      http.post("*/api/v1/projects/:projectId/tasks", async ({ request }) => {
        const input =
          (await request.json()) as components["schemas"]["TaskInput"];
        await release.promise;
        return HttpResponse.json({
          data: {
            ...input,
            id: "late-task",
            projectId: "website-redesign",
            reference: "WEB-99",
          },
        });
      }),
    );
    const { user } = show();
    await ready();
    await user.type(
      screen.getByRole("textbox", { name: "Add a task to Backlog" }),
      "Old project task{Enter}",
    );
    await screen.findByRole("article", { name: /Old project task/ });
    await user.click(screen.getByRole("link", { name: "Another project" }));
    await screen.findByRole("heading", { name: "Another project", level: 1 });
    release.resolve();
    await waitFor(() =>
      expect(
        screen.getByRole("region", { name: "Other backlog" }),
      ).toBeTruthy(),
    );
    expect(
      screen.queryByRole("article", { name: /Old project task/ }),
    ).toBeNull();
  });
  it("adds a task on Enter immediately, then replaces its temporary card with the server result", async () => {
    const release = deferred();
    server.use(
      http.post("*/api/v1/projects/:projectId/tasks", async ({ request }) => {
        const input =
          (await request.json()) as components["schemas"]["TaskInput"];
        await release.promise;
        const saved = {
          ...input,
          id: "saved-task",
          projectId: "website-redesign",
          reference: "WEB-99",
        };
        db.tasks.push(saved);
        return HttpResponse.json({ data: saved });
      }),
    );
    const { user } = show();
    await ready();
    await user.type(
      screen.getByRole("textbox", { name: "Add a task to Backlog" }),
      "Optimistic title{Enter}",
    );
    const card = await screen.findByRole("article", {
      name: "WEB-…: Optimistic title",
    });
    expect(card.getAttribute("aria-busy")).toBe("true");
    expect(db.tasks.some((task) => task.title === "Optimistic title")).toBe(
      false,
    );
    release.resolve();
    expect(
      await screen.findByRole("article", { name: "WEB-99: Optimistic title" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("article", { name: "WEB-…: Optimistic title" }),
    ).toBeNull();
    expect(writes()).toHaveLength(1);
  });
  it("rolls back a rejected task and restores the draft for retry", async () => {
    const release = deferred();
    server.use(
      http.post("*/api/v1/projects/:projectId/tasks", async () => {
        await release.promise;
        return HttpResponse.json(
          {
            error: { code: "UNAVAILABLE", message: "Task could not be saved." },
          },
          { status: 503 },
        );
      }),
    );
    const { user } = show();
    await ready();
    await user.type(
      screen.getByRole("textbox", { name: "Add a task to Backlog" }),
      "Retry this task{Enter}",
    );
    await screen.findByRole("article", { name: /WEB-…: Retry this task/ });
    release.resolve();
    expect(await screen.findByText("Task could not be saved.")).toBeTruthy();
    expect(
      screen.queryByRole("article", { name: /Retry this task/ }),
    ).toBeNull();
    expect(
      (
        screen.getByRole("textbox", {
          name: "Add a task to Backlog",
        }) as HTMLInputElement
      ).value,
    ).toBe("Retry this task");
    server.resetHandlers();
    await user.type(
      screen.getByRole("textbox", { name: "Add a task to Backlog" }),
      "{Enter}",
    );
    expect(
      await screen.findByRole("article", { name: "WEB-30: Retry this task" }),
    ).toBeTruthy();
  });
  it("rejects whitespace-only input without a task request", async () => {
    const { user } = show();
    await ready();
    await user.type(
      screen.getByRole("textbox", { name: "Add a task to Backlog" }),
      "   {Enter}",
    );
    expect(await screen.findByText("Enter a task title.")).toBeTruthy();
    expect(writes()).toHaveLength(0);
  });
  it("supports a keyboard move and persists it through the API", async () => {
    const { user } = show();
    await ready();
    await user.click(screen.getByRole("button", { name: "Move WEB-18" }));
    await user.click(
      screen.getByRole("menuitem", { name: "Move to In progress" }),
    );
    await waitFor(() =>
      expect(db.tasks.find((task) => task.id === "task-1")?.columnId).toBe(
        "column-1",
      ),
    );
    expect(
      within(screen.getByRole("region", { name: "In progress" })).getByRole(
        "article",
        { name: /WEB-18:/ },
      ),
    ).toBeTruthy();
  });
  it("restores the old column when a move-menu request fails", async () => {
    const release = deferred();
    server.use(
      http.post("*/api/v1/tasks/:taskId/move", async () => {
        await release.promise;
        return HttpResponse.json(
          { error: { code: "UNAVAILABLE", message: "Move failed." } },
          { status: 503 },
        );
      }),
    );
    const { user } = show();
    await ready();
    await user.click(screen.getByRole("button", { name: "Move WEB-18" }));
    await user.click(
      screen.getByRole("menuitem", { name: "Move to In progress" }),
    );
    await waitFor(() =>
      expect(
        within(screen.getByRole("region", { name: "In progress" })).getByRole(
          "article",
          { name: /WEB-18:/ },
        ),
      ).toBeTruthy(),
    );
    release.resolve();
    await waitFor(() =>
      expect(
        within(screen.getByRole("region", { name: "Backlog" })).getByRole(
          "article",
          { name: /WEB-18:/ },
        ),
      ).toBeTruthy(),
    );
    expect(db.tasks.find((task) => task.id === "task-1")?.columnId).toBe(
      "column-0",
    );
  });
});

describe("column lifecycle", () => {
  it("keeps a failed new-column request retryable without adding a phantom column", async () => {
    server.use(
      http.post("*/api/v1/projects/:projectId/columns", () =>
        HttpResponse.json(
          {
            error: { code: "UNAVAILABLE", message: "Column creation failed." },
          },
          { status: 503 },
        ),
      ),
    );
    const { user } = show();
    await ready();
    await user.click(screen.getByRole("button", { name: "Add column" }));
    await user.type(screen.getByLabelText("Column name"), "Retry column");
    await user.click(
      within(screen.getByRole("dialog", { name: "Add column" })).getByRole(
        "button",
        { name: "Add column" },
      ),
    );
    await screen.findByText("Column creation failed.");
    expect(db.columns).toHaveLength(4);
    expect(
      (screen.getByLabelText("Column name") as HTMLInputElement).value,
    ).toBe("Retry column");
    server.resetHandlers();
    await user.click(
      within(screen.getByRole("dialog", { name: "Add column" })).getByRole(
        "button",
        { name: "Add column" },
      ),
    );
    expect(
      await screen.findByRole("region", { name: "Retry column" }),
    ).toBeTruthy();
  });
  it("blocks column deletion until pending task saves have settled", async () => {
    const release = deferred();
    server.use(
      http.post("*/api/v1/projects/:projectId/tasks", async ({ request }) => {
        const input =
          (await request.json()) as components["schemas"]["TaskInput"];
        await release.promise;
        return HttpResponse.json({
          data: {
            ...input,
            id: "saved-pending",
            projectId: "website-redesign",
            reference: "WEB-99",
          },
        });
      }),
    );
    const { user } = show();
    await ready();
    await user.type(
      screen.getByRole("textbox", { name: "Add a task to Backlog" }),
      "Pending save{Enter}",
    );
    await screen.findByRole("article", { name: "WEB-…: Pending save" });
    await columnAction(user, "Backlog", "Delete column");
    await user.selectOptions(
      screen.getByLabelText("Move tasks to"),
      "column-1",
    );
    expect(
      screen
        .getByRole("button", { name: "Delete column" })
        .hasAttribute("disabled"),
    ).toBe(true);
    expect(screen.getByText("Wait for task changes to finish.")).toBeTruthy();
    expect(writes()).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    release.resolve();
    await screen.findByRole("article", { name: "WEB-99: Pending save" });
  });
  it("recognizes deletion confirmed by reload after the delete response is lost", async () => {
    db.columns.push({
      id: "empty",
      projectId: "website-redesign",
      name: "Empty",
      position: 4,
      isDone: false,
    });
    server.use(
      http.delete("*/api/v1/columns/:columnId", ({ params }) => {
        db.columns = db.columns.filter(
          (column) => column.id !== params.columnId,
        );
        return HttpResponse.error();
      }),
    );
    const { user } = show();
    await ready();
    await columnAction(user, "Empty", "Delete column");
    await user.click(screen.getByRole("button", { name: "Delete column" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Delete Empty?" }),
      ).toBeNull(),
    );
    expect(screen.queryByRole("region", { name: "Empty" })).toBeNull();
    expect(db.columns.some((column) => column.id === "empty")).toBe(false);
  });
  it("keeps confirmed moves and leaves deletion retryable when both a move and reload fail", async () => {
    const { user } = show();
    await ready();
    server.use(
      http.post("*/api/v1/tasks/:taskId/move", async ({ params, request }) => {
        if (params.taskId === "task-2")
          return HttpResponse.json(
            { error: { code: "UNAVAILABLE", message: "Move unavailable." } },
            { status: 503 },
          );
        const input = (await request.json()) as { columnId: string };
        const task = db.tasks.find((item) => item.id === params.taskId)!;
        task.columnId = input.columnId;
        return HttpResponse.json({ data: task });
      }),
    );
    server.use(
      http.get("*/api/v1/workspaces/:workspaceId/projects", () =>
        HttpResponse.json(
          { error: { code: "UNAVAILABLE", message: "Reload unavailable." } },
          { status: 503 },
        ),
      ),
    );
    await columnAction(user, "Backlog", "Delete column");
    await user.selectOptions(
      screen.getByLabelText("Move tasks to"),
      "column-1",
    );
    await user.click(screen.getByRole("button", { name: "Delete column" }));
    await screen.findByText(/Move unavailable. Confirmed task moves/);
    expect(
      screen
        .getByRole("button", { name: "Delete column" })
        .hasAttribute("disabled"),
    ).toBe(false);
    expect(writes().some((request) => request.method === "DELETE")).toBe(false);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(
      within(screen.getByRole("region", { name: "In progress" })).getByRole(
        "article",
        { name: /WEB-18:/ },
      ),
    ).toBeTruthy();
    expect(
      within(screen.getByRole("region", { name: "Backlog" })).getByRole(
        "article",
        { name: /WEB-19:/ },
      ),
    ).toBeTruthy();
  });
  it("leaves a column name unchanged when the rename request fails", async () => {
    server.use(
      http.patch("*/api/v1/columns/:columnId", () =>
        HttpResponse.json(
          { error: { code: "UNAVAILABLE", message: "Rename failed." } },
          { status: 503 },
        ),
      ),
    );
    const { user } = show();
    await ready();
    await columnAction(user, "Backlog", "Rename column");
    await user.clear(screen.getByLabelText("Column name"));
    await user.type(screen.getByLabelText("Column name"), "Rejected name");
    await user.click(screen.getByRole("button", { name: "Save name" }));
    expect(await screen.findByText("Rename failed.")).toBeTruthy();
    expect(db.columns[0].name).toBe("Backlog");
    expect(
      screen
        .getByRole("button", { name: "Save name" })
        .hasAttribute("disabled"),
    ).toBe(false);
  });
  it("validates and adds a column with the existing form controls", async () => {
    const { user } = show();
    await ready();
    await user.click(screen.getByRole("button", { name: "Add column" }));
    const modal = screen.getByRole("dialog", { name: "Add column" });
    await user.click(within(modal).getByRole("button", { name: "Add column" }));
    expect(await screen.findByText("Enter a column name.")).toBeTruthy();
    await user.type(screen.getByLabelText("Column name"), "Quality assurance");
    await user.click(within(modal).getByRole("button", { name: "Add column" }));
    expect(
      await screen.findByRole("region", { name: "Quality assurance" }),
    ).toBeTruthy();
    expect(db.columns.at(-1)?.name).toBe("Quality assurance");
  });
  it("renames a column while preserving its position and Done flag", async () => {
    const { user } = show();
    await ready();
    await columnAction(user, "Done", "Rename column");
    await user.clear(screen.getByLabelText("Column name"));
    await user.type(screen.getByLabelText("Column name"), "Shipped");
    await user.click(screen.getByRole("button", { name: "Save name" }));
    expect(await screen.findByRole("region", { name: "Shipped" })).toBeTruthy();
    expect(db.columns[3]).toMatchObject({
      name: "Shipped",
      position: 3,
      isDone: true,
    });
  });
  it("requires a destination before deleting a populated column and preserves all tasks", async () => {
    const { user } = show();
    await ready();
    await columnAction(user, "Backlog", "Delete column");
    expect(
      screen.getByText(
        "This column contains 3 tasks. Choose where to move them before deleting it.",
      ),
    ).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: "Delete column" })
        .hasAttribute("disabled"),
    ).toBe(true);
    expect(writes()).toHaveLength(0);
    await user.selectOptions(
      screen.getByLabelText("Move tasks to"),
      "column-1",
    );
    await user.click(screen.getByRole("button", { name: "Delete column" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Delete Backlog?" }),
      ).toBeNull(),
    );
    await waitFor(() =>
      expect(screen.queryByRole("region", { name: "Backlog" })).toBeNull(),
    );
    expect(db.tasks).toHaveLength(12);
    expect(
      db.tasks.filter((task) => task.columnId === "column-1"),
    ).toHaveLength(6);
    expect(writes().map((request) => request.method)).toEqual([
      "POST",
      "POST",
      "POST",
      "DELETE",
    ]);
  });
  it("cancels deletion without any API writes", async () => {
    const { user } = show();
    await ready();
    await columnAction(user, "Backlog", "Delete column");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("region", { name: "Backlog" })).toBeTruthy();
    expect(writes()).toHaveLength(0);
  });
  it("deletes an empty column without asking for a destination", async () => {
    db.columns.push({
      id: "empty",
      projectId: "website-redesign",
      name: "Empty",
      position: 4,
      isDone: false,
    });
    const { user } = show();
    await ready();
    await columnAction(user, "Empty", "Delete column");
    expect(screen.queryByLabelText("Move tasks to")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Delete column" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Delete Empty?" }),
      ).toBeNull(),
    );
    await waitFor(() =>
      expect(screen.queryByRole("region", { name: "Empty" })).toBeNull(),
    );
    expect(db.columns.some((column) => column.id === "empty")).toBe(false);
  });
  it("does not allow deleting the only column while it still contains tasks", async () => {
    db.columns = [db.columns[0]];
    db.tasks.forEach((task) => {
      task.columnId = "column-0";
    });
    const { user } = show();
    await ready();
    await columnAction(user, "Backlog", "Delete column");
    expect(
      screen.getByText("Create another column before deleting this one."),
    ).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: "Delete column" })
        .hasAttribute("disabled"),
    ).toBe(true);
    expect(writes()).toHaveLength(0);
  });
  it("resyncs confirmed partial moves instead of claiming an unverified rollback", async () => {
    server.use(
      http.post("*/api/v1/tasks/:taskId/move", async ({ params, request }) => {
        if (params.taskId === "task-2")
          return HttpResponse.json(
            { error: { code: "UNAVAILABLE", message: "Second move failed." } },
            { status: 503 },
          );
        const input = (await request.json()) as { columnId: string };
        const task = db.tasks.find((item) => item.id === params.taskId)!;
        task.columnId = input.columnId;
        return HttpResponse.json({ data: task });
      }),
    );
    const { user } = show();
    await ready();
    await columnAction(user, "Backlog", "Delete column");
    await user.selectOptions(
      screen.getByLabelText("Move tasks to"),
      "column-1",
    );
    await user.click(screen.getByRole("button", { name: "Delete column" }));
    expect(
      await screen.findByText(/Second move failed. Confirmed task moves/),
    ).toBeTruthy();
    expect(db.columns.some((column) => column.id === "column-0")).toBe(true);
    expect(db.tasks.find((task) => task.id === "task-1")?.columnId).toBe(
      "column-1",
    );
    expect(db.tasks[1].columnId).toBe("column-0");
    expect(writes().some((request) => request.method === "DELETE")).toBe(false);
  });
});

describe("invalid due-date rendering", () => {
  it.each(["not-a-date", "2026-99-99", "0000-00-00", "2026-02-30"])(
    "keeps the board usable with %s",
    (dueDate) => {
      db.tasks[0].dueDate = dueDate;
      show();
      return ready().then(() => {
        const card = screen.getByRole("article", { name: /WEB-18:/ });
        expect(within(card).queryByText(/Overdue/)).toBeNull();
        expect(card.querySelector("time")).toBeNull();
      });
    },
  );
});

describe("shared workspace read-only guard", () => {
  it.each(["add", "move", "column", "order", "delete"])(
    "blocks %s before making a write request",
    async (action) => {
      const { result } = renderHook(() => useBoard("website-redesign", true));
      await waitFor(() => expect(result.current.data).not.toBeNull());
      expect(result.current.data?.canEdit).toBe(false);
      const mutation =
        action === "add"
          ? () => result.current.addTask("column-0", "Forbidden task")
          : action === "move"
            ? () => result.current.moveTask("task-1", "column-1")
            : action === "column"
              ? () => result.current.changeColumn(null, "Forbidden column")
              : action === "order"
                ? () =>
                    result.current.reorderColumns([
                      "column-3",
                      "column-2",
                      "column-1",
                      "column-0",
                    ])
                : () => result.current.removeColumn("column-0", "column-1");
      await expect(mutation()).rejects.toThrow("This board is read-only.");
      expect(writes()).toHaveLength(0);
    },
  );
});
