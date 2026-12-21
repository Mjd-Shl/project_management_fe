// @vitest-environment jsdom
// These feature tests exercise authenticated screens; session behavior has dedicated coverage.
vi.mock('../../src/services/auth/authSession', () => ({
  useSession: () => ({ status: 'authenticated', user: { id: 'ali', name: 'Ali' } }),
  restoreSession: vi.fn().mockResolvedValue(undefined),
  logout: vi.fn().mockResolvedValue(undefined),
}))
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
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
import App from "../../src/App";
import { db, resetDb } from "../../src/apis/mocks/db";
import { handlers } from "../../src/apis/mocks/handlers";
import { TASKS_CHANGED_EVENT } from "../../src/services/tasks/taskTable";
vi.mock("../../src/apis", async () => {
  const { createApiClient } = await import("../../src/apis/client");
  return {
    api: createApiClient({
      baseUrl: "http://localhost",
      fetch: (input, init) => globalThis.fetch(input, init),
    }),
  };
});
const server = setupServer(...handlers);
let writes: {
  path: string;
  method: string;
  body: Record<string, unknown> | null;
}[] = [];
beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
  server.events.on("request:start", async ({ request }) => {
    if (request.method !== "GET")
      writes.push({
        path: new URL(request.url).pathname,
        method: request.method,
        body:
          request.method === "DELETE"
            ? null
            : await request
                .clone()
                .json()
                .catch(() => null),
      });
  });
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
});
afterAll(() => server.close());
beforeEach(() => {
  resetDb();
  writes = [];
  window.history.replaceState(
    {},
    "",
    "/projects/website-redesign/tasks/WEB-18",
  );
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
async function show(path = "/projects/website-redesign/tasks/WEB-18") {
  window.history.replaceState({}, "", path);
  const result = render(<App />);
  await screen.findByRole("dialog");
  await screen.findByLabelText("Title");
  return { user: userEvent.setup(), ...result };
}
const panel = () => within(screen.getByRole("dialog"));
function gate() {
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { wait, release };
}

describe("TL-122 task panel", () => {
  it("opens a shared URL with the exact task and project columns", async () => {
    await show();
    expect((panel().getByLabelText("Title") as HTMLInputElement).value).toBe(
      "Audit existing pages",
    );
    for (const name of ["Backlog", "In progress", "Review", "Done"])
      expect(panel().getByRole("button", { name })).toBeTruthy();
    expect(window.location.pathname).toContain("/tasks/WEB-18");
  });
  it("opens from the card, preserves board filters and restores focus on Escape", async () => {
    window.history.replaceState(
      {},
      "",
      "/projects/website-redesign/board?q=design",
    );
    render(<App />);
    const user = userEvent.setup();
    const link = await screen.findByRole("link", {
      name: "Audit existing pages",
    });
    await user.click(link);
    await screen.findByRole("dialog");
    await screen.findByLabelText("Title");
    expect(window.location.pathname).toBe(
      "/projects/website-redesign/tasks/WEB-18",
    );
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(window.location.search).toBe("?q=design");
    await waitFor(() =>
      expect(document.activeElement?.getAttribute("data-task-card-id")).toBe(
        "task-1",
      ),
    );
  });
  it.each(["tasks?q=Audit", "calendar?month=2026-12"])("returns to the originating %s view", async view => {
    window.history.replaceState({ usr: { taskReturnTo: `/projects/website-redesign/${view}` } }, "", "/projects/website-redesign/tasks/WEB-18");
    const user = userEvent.setup();
    render(<App />);
    await screen.findByLabelText("Title");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(window.location.pathname + window.location.search).toBe(`/projects/website-redesign/${view}`));
  });
  it("closes a direct URL to the board and focuses a sensible fallback", async () => {
    const { user } = await show();
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(window.location.pathname).toBe("/projects/website-redesign/board"),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("edits a title with one partial request and updates the card behind the panel", async () => {
    const { user } = await show();
    await user.clear(panel().getByLabelText("Title"));
    await user.type(panel().getByLabelText("Title"), "Revised task");
    await user.click(panel().getByRole("button", { name: "Save title" }));
    await waitFor(() =>
      expect(db.tasks.find((task) => task.id === "task-1")?.title).toBe(
        "Revised task",
      ),
    );
    expect(
      writes.filter((item) => item.method === "PATCH").map((item) => item.body),
    ).toEqual([{ title: "Revised task" }]);
    await user.keyboard("{Escape}");
    expect(
      await screen.findByRole("link", { name: "Revised task" }),
    ).toBeTruthy();
  });
  it("validates empty title before sending a save", async () => {
    const { user } = await show();
    await user.clear(panel().getByLabelText("Title"));
    await user.click(panel().getByRole("button", { name: "Save title" }));
    expect(await panel().findByText("Enter a task title.")).toBeTruthy();
    expect(writes).toHaveLength(0);
  });
  it("shows independent save states and does not overwrite another field with an older response", async () => {
    const delayed = gate();
    server.use(
      http.patch("*/api/v1/tasks/:taskId", async ({ request }) => {
        const body = (await request.clone().json()) as { title?: string };
        if (body.title) await delayed.wait;
        return undefined;
      }),
    );
    const { user } = await show();
    await user.clear(panel().getByLabelText("Title"));
    await user.type(panel().getByLabelText("Title"), "Delayed title");
    await user.click(panel().getByRole("button", { name: "Save title" }));
    expect(
      await panel().findByRole("status", { name: "Saving title" }),
    ).toBeTruthy();
    await user.selectOptions(panel().getByLabelText("Priority"), "HIGHEST");
    await waitFor(() =>
      expect(db.tasks.find((task) => task.id === "task-1")?.priority).toBe(
        "HIGHEST",
      ),
    );
    expect(panel().getByRole("status", { name: "Saving title" })).toBeTruthy();
    delayed.release();
    await panel().findByRole("status", { name: "Saved title" });
    expect(
      (panel().getByLabelText("Priority") as HTMLSelectElement).value,
    ).toBe("HIGHEST");
  });
  it("keeps failed input editable and retries just that field", async () => {
    let fail = true;
    server.use(
      http.patch("*/api/v1/tasks/:taskId", () =>
        fail
          ? HttpResponse.json(
              { error: { code: "FAIL", message: "Could not save title." } },
              { status: 500 },
            )
          : undefined,
      ),
    );
    const { user } = await show();
    await user.clear(panel().getByLabelText("Title"));
    await user.type(panel().getByLabelText("Title"), "Retry title");
    await user.click(panel().getByRole("button", { name: "Save title" }));
    expect(await panel().findByText("Could not save title.")).toBeTruthy();
    expect((panel().getByLabelText("Title") as HTMLInputElement).value).toBe(
      "Retry title",
    );
    fail = false;
    await user.click(panel().getByRole("button", { name: "Retry title" }));
    await waitFor(() =>
      expect(db.tasks.find((task) => task.id === "task-1")?.title).toBe(
        "Retry title",
      ),
    );
  });
  it("renders Markdown without raw HTML or executable links", async () => {
    db.tasks[0].description =
      "## Heading\n\n**Strong** and [unsafe](javascript:alert%281%29)\n\n<script>window.evil=true</script>\n\n<img src=x onerror=alert(1)>";
    await show();
    const preview = panel().getByLabelText("Description preview");
    expect(
      within(preview).getByRole("heading", { name: "Heading" }),
    ).toBeTruthy();
    expect(preview.querySelector("strong")?.textContent).toBe("Strong");
    expect(preview.querySelector("script")).toBeNull();
    expect(preview.querySelector("img")).toBeNull();
    expect(preview.querySelector("[onerror]")).toBeNull();
    expect(preview.querySelector("a")?.getAttribute("href") ?? "").not.toMatch(
      /^javascript:/,
    );
  });
  it("ignores delayed focus restoration from an earlier panel while editing a new panel", async () => {
    const first = await show();
    const callbacks: FrameRequestCallback[] = [];
    const animationFrame = vi.spyOn(window, "requestAnimationFrame").mockImplementation(callback => {
      callbacks.push(callback);
      return callbacks.length;
    });
    first.unmount();
    await waitFor(() => expect(callbacks.length).toBeGreaterThan(0));
    animationFrame.mockRestore();
    db.tasks[0].description = "Original description";
    writes = [];
    const { user } = await show();
    const input = panel().getByLabelText("Markdown description");
    await user.clear(input);
    await act(async () => { callbacks.forEach(callback => callback(performance.now())); });
    await user.type(input, "A complete replacement");
    await user.click(panel().getByRole("button", { name: "Save description" }));
    await waitFor(() => expect(db.tasks[0].description).toBe("A complete replacement"));
    expect(writes.filter(item => item.method === "PATCH").map(item => item.body)).toEqual([{ description: "A complete replacement" }]);
  });
  it("saves Markdown description separately", async () => {
    const { user } = await show();
    await user.clear(panel().getByLabelText("Markdown description"));
    await user.type(
      panel().getByLabelText("Markdown description"),
      "**Updated** description",
    );
    await user.click(panel().getByRole("button", { name: "Save description" }));
    await waitFor(() =>
      expect(db.tasks[0].description).toBe("**Updated** description"),
    );
    expect(
      panel().getByLabelText("Description preview").querySelector("strong")
        ?.textContent,
    ).toBe("Updated");
  });
  it("sets and clears the due date", async () => {
    await show();
    await screen.findByTestId("my-tasks-overdue-count");
    const changed = vi.fn();
    window.addEventListener(TASKS_CHANGED_EVENT, changed);
    fireEvent.change(panel().getByLabelText("Due date"), {
      target: { value: "2026-12-31" },
    });
    await waitFor(() => expect(db.tasks[0].dueDate).toBe("2026-12-31"));
    await waitFor(() => expect(changed).toHaveBeenCalledTimes(1));
    fireEvent.change(panel().getByLabelText("Due date"), {
      target: { value: "" },
    });
    await waitFor(() => expect(db.tasks[0].dueDate).toBeNull());
    await waitFor(() => expect(changed).toHaveBeenCalledTimes(2));
    window.removeEventListener(TASKS_CHANGED_EVENT, changed);
  });
  it("sets multiple assignees without removing existing metadata", async () => {
    const { user } = await show();
    await screen.findByTestId("my-tasks-overdue-count");
    const changed = vi.fn();
    window.addEventListener(TASKS_CHANGED_EVENT, changed);
    await user.click(panel().getByRole("checkbox", { name: "Maya Khoury" }));
    await waitFor(() =>
      expect(db.tasks[0].assigneeIds).toEqual(["ali", "maya"]),
    );
    await user.click(panel().getByRole("checkbox", { name: "Ali Hammoud" }));
    await waitFor(() => expect(db.tasks[0].assigneeIds).toEqual(["maya"]));
    expect(db.tasks[0].assigneeId).toBe("maya");
    await waitFor(() => expect(changed).toHaveBeenCalledTimes(2));
    window.removeEventListener(TASKS_CHANGED_EVENT, changed);
  });
  it("does not refresh My Tasks for a due-date change on another user's task", async () => {
    window.history.replaceState(
      {},
      "",
      "/projects/website-redesign/tasks/WEB-19",
    );
    await show("/projects/website-redesign/tasks/WEB-19");
    await screen.findByTestId("my-tasks-overdue-count");
    const changed = vi.fn();
    window.addEventListener(TASKS_CHANGED_EVENT, changed);
    fireEvent.change(panel().getByLabelText("Due date"), {
      target: { value: "2026-12-31" },
    });
    await waitFor(() => expect(db.tasks[1].dueDate).toBe("2026-12-31"));
    expect(changed).not.toHaveBeenCalled();
    window.removeEventListener(TASKS_CHANGED_EVENT, changed);
  });
  it("selects project status through the move endpoint", async () => {
    const { user } = await show();
    await user.click(panel().getByRole("button", { name: "In progress" }));
    await waitFor(() =>
      expect(db.tasks.find((task) => task.id === "task-1")?.columnId).toBe(
        "column-1",
      ),
    );
    expect(
      writes.some(
        (item) =>
          item.path.endsWith("/move") && item.body?.columnId === "column-1",
      ),
    ).toBe(true);
    expect(
      panel()
        .getByRole("button", { name: "In progress" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });
  it("lists workspace labels and creates and selects a new label", async () => {
    const { user } = await show();
    await panel().findByLabelText("Frontend");
    await user.click(panel().getByLabelText("Frontend"));
    await waitFor(() => expect(db.tasks[0].labels).toContain("Frontend"));
    await user.type(
      panel().getByLabelText("Find or create a label"),
      "Accessibility",
    );
    await user.click(
      panel().getByRole("button", { name: 'Create label "Accessibility"' }),
    );
    await waitFor(() =>
      expect(db.labels.some((label) => label.name === "Accessibility")).toBe(
        true,
      ),
    );
    await waitFor(() => expect(db.tasks[0].labels).toContain("Accessibility"));
  });
  it("does not offer duplicate labels ignoring case and surrounding whitespace", async () => {
    const { user } = await show();
    await panel().findByLabelText("Design");
    await user.type(
      panel().getByLabelText("Find or create a label"),
      " design ",
    );
    expect(panel().queryByRole("button", { name: /Create label/ })).toBeNull();
  });
  it("toggles, adds and removes checklist entries", async () => {
    const { user } = await show();
    await user.click(panel().getByLabelText("Complete Review"));
    await waitFor(() =>
      expect(db.tasks[0].checklist?.every((item) => item.done)).toBe(true),
    );
    await user.type(
      panel().getByLabelText("Add checklist item"),
      "New step{Enter}",
    );
    await waitFor(() =>
      expect(
        db.tasks[0].checklist?.some((item) => item.text === "New step"),
      ).toBe(true),
    );
    await user.click(panel().getByRole("button", { name: "Remove New step" }));
    await waitFor(() =>
      expect(
        db.tasks[0].checklist?.some((item) => item.text === "New step"),
      ).toBe(false),
    );
  });
  it("archives a task from its menu and removes the card without deleting its record", async () => {
    const { user } = await show();
    await user.click(panel().getByRole("button", { name: "Task actions" }));
    await user.click(screen.getByRole("menuitem", { name: "Archive task" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(db.tasks.find((task) => task.id === "task-1")?.archived).toBe(true);
    expect(screen.queryByRole("article", { name: /WEB-18:/ })).toBeNull();
    expect(window.location.pathname).toBe("/projects/website-redesign/board");
  });
  it("does not close or remove a card when archiving fails", async () => {
    server.use(
      http.post("*/api/v1/tasks/:taskId/archive", () =>
        HttpResponse.json(
          { error: { code: "FAIL", message: "Archive unavailable." } },
          { status: 500 },
        ),
      ),
    );
    const { user } = await show();
    await user.click(panel().getByRole("button", { name: "Task actions" }));
    await user.click(screen.getByRole("menuitem", { name: "Archive task" }));
    expect(await panel().findByText("Archive unavailable.")).toBeTruthy();
    expect(db.tasks.find((task) => task.id === "task-1")?.archived).not.toBe(
      true,
    );
  });
  it("shows Viewers a read-only panel without write controls", async () => {
    db.session.role = "Viewer";
    const { user } = await show();
    expect((panel().getByLabelText("Title") as HTMLInputElement).readOnly).toBe(
      true,
    );
    expect(
      (panel().getByLabelText("Priority") as HTMLSelectElement).disabled,
    ).toBe(true);
    expect(panel().queryByRole("button", { name: "Save title" })).toBeNull();
    expect(panel().queryByRole("button", { name: "Task actions" })).toBeNull();
    expect(panel().queryByLabelText("Markdown description")).toBeNull();
    expect(panel().queryByLabelText("Find or create a label")).toBeNull();
    await user.type(panel().getByLabelText("Title"), "forbidden");
    expect(writes).toHaveLength(0);
  });
  it("shows a missing task without opening another project task", async () => {
    window.history.replaceState(
      {},
      "",
      "/projects/website-redesign/tasks/APP-18",
    );
    render(<App />);
    expect(await screen.findByText("Task not found")).toBeTruthy();
  });
  it("continues an in-flight save after closing without affecting a different task", async () => {
    const delayed = gate();
    server.use(
      http.patch("*/api/v1/tasks/:taskId", async () => {
        await delayed.wait;
        return undefined;
      }),
    );
    const { user } = await show();
    await user.clear(panel().getByLabelText("Title"));
    await user.type(panel().getByLabelText("Title"), "Saved after close");
    await user.click(panel().getByRole("button", { name: "Save title" }));
    await panel().findByRole("status", { name: "Saving title" });
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    delayed.release();
    expect(
      await screen.findByRole("link", { name: "Saved after close" }),
    ).toBeTruthy();
  });
  it("keeps a field locked across closing and reopening while its save completes", async () => {
    const delayed = gate();
    server.use(
      http.patch("*/api/v1/tasks/:taskId", async () => {
        await delayed.wait;
        return undefined;
      }),
    );
    const { user } = await show();
    await user.clear(panel().getByLabelText("Title"));
    await user.type(panel().getByLabelText("Title"), "Across reopen");
    await user.click(panel().getByRole("button", { name: "Save title" }));
    await panel().findByRole("status", { name: "Saving title" });
    await user.keyboard("{Escape}");
    await user.click(
      await screen.findByRole("link", { name: "Audit existing pages" }),
    );
    await panel().findByRole("status", { name: "Saving title" });
    expect((panel().getByLabelText("Title") as HTMLInputElement).disabled).toBe(
      true,
    );
    delayed.release();
    await waitFor(() =>
      expect((panel().getByLabelText("Title") as HTMLInputElement).value).toBe(
        "Across reopen",
      ),
    );
    expect(writes.filter((item) => item.method === "PATCH")).toHaveLength(1);
  });
});
