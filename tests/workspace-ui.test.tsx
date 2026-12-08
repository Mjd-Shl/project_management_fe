// @vitest-environment jsdom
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
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import axe from "axe-core";
import { setupServer } from "msw/node";
import { handlers } from "../src/apis/mocks/handlers";
import { db, resetDb } from "../src/apis/mocks/db";
import App from "../src/App";
import { createDesignWorkspace } from "../src/apis/mocks/designData";
import {
  getWorkspace,
  resetWorkspace,
  updateWorkspace,
} from "../src/services/workspaceStore";

const server = setupServer(...handlers);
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
afterAll(() => server.close());
const auth = vi.hoisted(() => ({ restoreSession: vi.fn(), logout: vi.fn() }));
vi.mock("../src/services/authSession", () => ({
  useSession: () => ({
    status: "authenticated",
    user: { id: "mh", name: "Maya Haddad" },
  }),
  restoreSession: auth.restoreSession,
  logout: auth.logout,
  login: vi.fn(),
  signup: vi.fn(),
  publicAuthRequest: vi.fn(),
}));
function show(path: string) {
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
  return { ...view, user: userEvent.setup() };
}
beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
  if (!Element.prototype.hasPointerCapture)
    Element.prototype.hasPointerCapture = () => false;
  if (!Element.prototype.setPointerCapture)
    Element.prototype.setPointerCapture = () => {};
  if (!Element.prototype.releasePointerCapture)
    Element.prototype.releasePointerCapture = () => {};
  if (!Element.prototype.scrollIntoView)
    Element.prototype.scrollIntoView = () => {};
});
beforeEach(() => {
  resetDb();
  resetWorkspace(createDesignWorkspace());
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  auth.restoreSession.mockReset().mockResolvedValue(undefined);
  auth.logout.mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  resetWorkspace();
});

describe("design screen routes", () => {
  it.each([
    ["/w/atlas-studio", "Atlas Studio"],
    ["/w/atlas-studio/projects", "Projects"],
    ["/w/atlas-studio/my-tasks", "My Tasks"],
    ["/w/atlas-studio/members", "Members"],
    ["/w/atlas-studio/settings", "Settings"],
    ["/profile", "Profile and notifications"],
    ["/projects/website-redesign/board", "Website redesign"],
    ["/projects/website-redesign/list", "Website redesign"],
    ["/projects/website-redesign/calendar", "Website redesign"],
    ["/projects/website-redesign/expenses", "Website redesign"],
  ])("renders %s inside the shared shell", (path, title) => {
    show(path);
    expect(screen.getByRole("heading", { level: 1, name: title })).toBeTruthy();
    expect(
      screen.getByRole("complementary", { name: "Main sidebar" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("navigation", { name: "Breadcrumbs" }),
    ).toBeTruthy();
    expect(
      screen.queryByText("This page is ready for its feature implementation."),
    ).toBeNull();
  });
  it("shows a real task panel on direct task links", () => {
    show("/projects/website-redesign/tasks/WEB-18");
    expect(screen.getByRole("dialog", { name: "WEB-18" })).toBeTruthy();
    expect(
      (screen.getByLabelText("Task title") as HTMLInputElement).value,
    ).toBe("Build the homepage hero and navigation");
  });
  it("handles missing projects and tasks", () => {
    const view = show("/projects/missing/board");
    expect(screen.getByText("Project not found")).toBeTruthy();
    view.unmount();
    resetWorkspace(createDesignWorkspace());
    show("/projects/website-redesign/tasks/WEB-999");
    expect(screen.getByRole("dialog", { name: "Task not found" })).toBeTruthy();
  });
});

describe("shell navigation and overlays", () => {
  it("navigates through the shared sidebar", async () => {
    const { user } = show("/w/atlas-studio");
    const nav = screen.getByRole("navigation", {
      name: "Workspace navigation",
    });
    await user.click(within(nav).getByRole("link", { name: "Projects" }));
    expect(
      screen.getByRole("heading", { level: 1, name: "Projects" }),
    ).toBeTruthy();
  });
  it("collapses and expands the desktop sidebar", async () => {
    const { user } = show("/w/atlas-studio");
    await user.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(
      screen.getByRole("link", { name: "Taskline home" }).textContent,
    ).toContain("TASKLINE");
  });
  it("opens a mobile navigation drawer and closes it after navigation", async () => {
    const { user } = show("/w/atlas-studio");
    await user.click(screen.getByRole("button", { name: "Open menu" }));
    const drawer = screen.getByRole("dialog", { name: "Navigation" });
    await user.click(within(drawer).getByRole("link", { name: "Members" }));
    expect(
      await screen.findByRole("heading", { name: "Members", level: 1 }),
    ).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: "Navigation" })).toBeNull();
  });
  it("opens Ctrl+K search, filters results, and opens a task", async () => {
    const { user } = show("/w/atlas-studio");
    await user.keyboard("{Control>}k{/Control}");
    const dialog = screen.getByRole("dialog", { name: "Search" });
    await user.type(
      within(dialog).getByRole("textbox", {
        name: "Search projects and tasks",
      }),
      "pricing",
    );
    await user.click(
      within(dialog).getByRole("link", {
        name: /WEB-21.*Design the new pricing page/,
      }),
    );
    expect(await screen.findByRole("dialog", { name: "WEB-21" })).toBeTruthy();
  });
  it("marks notifications read and shows an empty unread state", async () => {
    const { user } = show("/w/atlas-studio");
    await user.click(
      screen.getByRole("button", { name: "3 unread notifications" }),
    );
    const drawer = screen.getByRole("dialog", { name: "Notifications" });
    await user.click(
      within(drawer).getByRole("button", { name: "Mark all as read" }),
    );
    await user.click(within(drawer).getByRole("button", { name: /Unread/ }));
    expect(within(drawer).getByText("You’re all caught up")).toBeTruthy();
    expect(getWorkspace().notifications.every((item) => item.read)).toBe(true);
  });
});

describe("projects and task interactions", () => {
  it("filters projects and includes archived projects on request", async () => {
    const { user } = show("/w/atlas-studio/projects");
    expect(screen.queryByRole("link", { name: "Internal tooling" })).toBeNull();
    await user.click(screen.getByLabelText("Show archived"));
    expect(screen.getByRole("link", { name: "Internal tooling" })).toBeTruthy();
    await user.type(screen.getByLabelText("Search projects"), "Brand");
    expect(screen.getByRole("link", { name: "Brand refresh" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Website redesign" })).toBeNull();
  });
  it("creates a project using the existing modal, controls and validation", async () => {
    const { user } = show("/w/atlas-studio/projects");
    await user.click(screen.getByRole("button", { name: "New project" }));
    const dialog = screen.getByRole("dialog", { name: "New project" });
    await user.click(
      within(dialog).getByRole("button", { name: "Create project" }),
    );
    expect(await screen.findByText("Enter a project name.")).toBeTruthy();
    await user.type(within(dialog).getByLabelText("Name"), "Client hub");
    expect(
      (within(dialog).getByLabelText("Key") as HTMLInputElement).value,
    ).toBe("CH");
    await user.type(
      within(dialog).getByLabelText("Budget (optional)"),
      "12000",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Create project" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(
      getWorkspace().projects.find((project) => project.key === "CH")?.budget
        ?.amount,
    ).toBe(12000);
    expect(screen.getByRole("link", { name: "Client hub" })).toBeTruthy();
  });
  it("adds an API board task with Enter inside the shared shell", async () => {
    const { user } = show("/projects/website-redesign/board");
    const before = db.tasks.length;
    await user.type(
      await screen.findByLabelText("Add a task to Backlog"),
      "Write integration checks{Enter}",
    );
    await screen.findByRole("article", {
      name: /WEB-30: Write integration checks/,
    });
    expect(
      db.tasks.some((task) => task.title === "Write integration checks"),
    ).toBe(true);
    expect(db.tasks).toHaveLength(before + 1);
  });
  it("moves API board tasks through the shared shell", async () => {
    const { user } = show("/projects/website-redesign/board");
    await user.click(
      await screen.findByRole("button", { name: "Move WEB-18" }),
    );
    await user.click(screen.getByRole("menuitem", { name: "Move to Done" }));
    await waitFor(() =>
      expect(db.tasks.find((task) => task.id === "task-1")?.columnId).toBe(
        "column-3",
      ),
    );
    expect(
      within(screen.getByRole("region", { name: "Done" })).getByRole(
        "article",
        { name: /WEB-18:/ },
      ),
    ).toBeTruthy();
  });
  it("preserves task filters when changing project views", async () => {
    const { user } = show("/projects/website-redesign/board?q=pricing");
    await user.click(screen.getByRole("link", { name: "List" }));
    expect(
      (screen.getByLabelText("Filter tasks") as HTMLInputElement).value,
    ).toBe("pricing");
    expect(
      screen.getByRole("link", { name: "Design the new pricing page" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("link", { name: "Write copy for the About page" }),
    ).toBeNull();
  });
  it("edits a task, adds a checklist item, and posts a comment", async () => {
    const { user } = show("/projects/website-redesign/tasks/WEB-18");
    await user.selectOptions(screen.getByLabelText("Task priority"), "low");
    await user.click(screen.getByRole("button", { name: "Done" }));
    await user.type(
      screen.getByLabelText("New checklist item"),
      "Review keyboard flow",
    );
    await user.click(
      screen.getByRole("button", { name: "Add checklist item" }),
    );
    await user.type(
      screen.getByLabelText("Add a comment"),
      "Ready for review.",
    );
    await user.click(screen.getByRole("button", { name: "Comment" }));
    const task = getWorkspace().tasks.find(
      (task) => task.reference === "WEB-18",
    )!;
    expect(task.priority).toBe("low");
    expect(task.columnId).toBe("done");
    expect(task.checklist.at(-1)?.text).toBe("Review keyboard flow");
    expect(task.comments.at(-1)?.text).toBe("Ready for review.");
  });
  it("navigates calendar months and returns to today", async () => {
    const { user } = show("/projects/website-redesign/calendar");
    const month = new Intl.DateTimeFormat("en-US", {
      month: "long",
      year: "numeric",
    }).format(new Date());
    expect(screen.getByRole("heading", { name: month })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Next month" }));
    expect(screen.queryByRole("heading", { name: month })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Today" }));
    expect(screen.getByRole("heading", { name: month })).toBeTruthy();
  });
});

describe("workspace, expenses and permissions", () => {
  it("keeps approved and rejected expenses read-only inside the shared shell", async () => {
    show("/projects/website-redesign/expenses");
    await screen.findByRole("article", { name: "Duplicate subscription" });
    expect(
      screen.queryByRole("button", { name: "Edit Duplicate subscription" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Delete Equipment supplies" }),
    ).toBeNull();
    expect(
      screen.getAllByRole("navigation", { name: "Project views" }),
    ).toHaveLength(1);
    expect(
      screen.getAllByRole("navigation", { name: "Workspace navigation" }),
    ).toHaveLength(1);
  });
  it("logs an expense through the merged API mocks and updates the pending budget", async () => {
    const { user } = show("/projects/website-redesign/expenses");
    const pending = db.expenses
      .filter((item) => item.status === "PENDING")
      .reduce((sum, item) => sum + item.amountCents, 0);
    await user.click(
      await screen.findByRole("button", { name: "Log expense" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Log expense" });
    await user.type(within(dialog).getByLabelText("Amount (USD)"), "123.45");
    await user.type(within(dialog).getByLabelText("Note"), "Monthly hosting");
    await user.click(
      within(dialog).getByRole("button", { name: "Save expense" }),
    );
    await screen.findByRole("article", { name: "Monthly hosting" });
    expect(
      db.expenses.find((item) => item.note === "Monthly hosting")?.amountCents,
    ).toBe(12345);
    expect(
      db.expenses
        .filter((item) => item.status === "PENDING")
        .reduce((sum, item) => sum + item.amountCents, 0),
    ).toBe(pending + 12345);
  });
  it("honors the shared workspace Viewer role on the merged expenses page", async () => {
    updateWorkspace((draft) => {
      draft.profile.role = "Viewer";
    });
    show("/projects/website-redesign/expenses");
    await screen.findByRole("article", { name: "User research incentives" });
    expect(screen.queryByRole("button", { name: "Log expense" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Edit User research incentives" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Delete User research incentives" }),
    ).toBeNull();
  });
  it("opens another design project expenses directly with its currency and one shared shell", async () => {
    show("/projects/brand-refresh/expenses");
    await screen.findByText("No expenses found");
    expect(
      db.budgets.find((budget) => budget.projectId === "brand-refresh")
        ?.currency,
    ).toBe("EUR");
    expect(
      screen.getAllByRole("navigation", { name: "Project views" }),
    ).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Log expense" })).toBeTruthy();
  });
  it("invites people and updates member roles", async () => {
    const { user } = show("/w/atlas-studio/members");
    await user.selectOptions(
      screen.getByLabelText("Role for Lina Saab"),
      "Admin",
    );
    expect(
      getWorkspace().members.find((member) => member.id === "ls")?.role,
    ).toBe("Admin");
    await user.click(screen.getByRole("button", { name: "Invite people" }));
    const dialog = screen.getByRole("dialog", {
      name: "Invite people to Atlas Studio",
    });
    await user.type(
      within(dialog).getByLabelText("Emails"),
      "new@example.com, another@example.com",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Send invitation" }),
    );
    expect(
      getWorkspace().invitations.filter((item) => item.status === "Pending")
        .length,
    ).toBe(4);
  });
  it("requires an exact workspace-name confirmation before deletion", async () => {
    const { user } = show("/w/atlas-studio/settings");
    expect(
      (
        screen.getByRole("button", {
          name: "Delete workspace",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    await user.type(
      screen.getByLabelText("Type Atlas Studio to confirm"),
      "atlas studio",
    );
    expect(
      (
        screen.getByRole("button", {
          name: "Delete workspace",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    await user.clear(screen.getByLabelText("Type Atlas Studio to confirm"));
    await user.type(
      screen.getByLabelText("Type Atlas Studio to confirm"),
      "Atlas Studio",
    );
    expect(
      (
        screen.getByRole("button", {
          name: "Delete workspace",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
  });
  it("updates the profile and notification preference", async () => {
    const { user } = show("/profile");
    await user.clear(screen.getByLabelText("Full name"));
    await user.type(screen.getByLabelText("Full name"), "Maya Updated");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(getWorkspace().profile.name).toBe("Maya Updated");
    await user.click(screen.getByLabelText("Email notifications"));
    expect(getWorkspace().profile.emailDigest).toBe(false);
    expect((screen.getByLabelText("Email") as HTMLInputElement).readOnly).toBe(
      true,
    );
  });
  it("keeps viewers read-only on projects and task panels", async () => {
    updateWorkspace((draft) => {
      draft.profile.role = "Viewer";
    });
    const { user } = show("/w/atlas-studio/projects");
    expect(screen.queryByRole("button", { name: "New project" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    await user.click(screen.getByRole("link", { name: "Website redesign" }));
    await screen.findByRole("region", { name: "Project board" });
    expect(screen.queryByLabelText("Add a task to Backlog")).toBeNull();
    await user.click(screen.getByRole("link", { name: "List" }));
    await user.click(
      screen.getByRole("link", { name: "Design the new pricing page" }),
    );
    expect(
      (screen.getByLabelText("Task priority") as HTMLSelectElement).disabled,
    ).toBe(true);
    expect(screen.queryByRole("button", { name: "Comment" })).toBeNull();
  });
});

describe("workspace accessibility semantics", () => {
  it.each([
    "/w/atlas-studio/projects",
    "/w/atlas-studio/members",
    "/projects/website-redesign/list",
  ])("checks labels and landmarks at %s", async (path) => {
    const { container } = show(path);
    const results = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(
      results.violations.map((issue) => ({
        id: issue.id,
        targets: issue.nodes.map((node) => node.target),
      })),
    ).toEqual([]);
  });
});

describe("merged board project integration", () => {
  it("opens another existing design project through the API-backed board", async () => {
    show("/projects/mobile-app/board");
    expect(
      await screen.findByRole("region", { name: "Project board" }),
    ).toBeTruthy();
    expect(db.projects.some((project) => project.id === "mobile-app")).toBe(
      true,
    );
    expect(screen.getAllByRole("article").length).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("complementary", { name: "Main sidebar" }),
    ).toHaveLength(1);
  });
});
