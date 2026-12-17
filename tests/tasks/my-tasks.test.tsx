// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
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
import { boardToday } from "../../src/apis/board/boardApi";
import { db, resetDb } from "../../src/apis/mocks/db";
import { handlers } from "../../src/apis/mocks/handlers";
import App from "../../src/App";
import { Toast } from "../../src/components/ui/Toast";
import MyTasksPage from "../../src/pages/MyTasksPage";
import { TaskDetailsPlaceholder } from "../../src/pages/project/TaskTablePage";
import { MyTasksProvider } from "../../src/services/tasks/MyTasksProvider";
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
let requests: Request[] = [];

const requestCount = (path: string) =>
  requests.filter(
    (request) => new URL(request.url).pathname === path,
  ).length;

function addDays(date: string, days: number) {
  const value = new Date(`${date}T12:00:00`);
  value.setDate(value.getDate() + days);
  return [
    value.getFullYear(),
    String(value.getMonth() + 1).padStart(2, "0"),
    String(value.getDate()).padStart(2, "0"),
  ].join("-");
}

function addProject() {
  const project = {
    id: "brand-campaign",
    workspaceId: "atlas-studio",
    name: "Brand campaign",
    key: "BRAND",
    color: "#6965db",
    description: "Brand campaign work.",
    members: db.members,
    archived: false,
  };
  db.projects.push(project);
  db.columns.push(
    {
      id: "brand-todo",
      projectId: project.id,
      name: "In progress",
      position: 0,
      isDone: false,
    },
    {
      id: "brand-done",
      projectId: project.id,
      name: "Done",
      position: 1,
      isDone: true,
    },
  );
  return project;
}

function addTask({
  id,
  projectId = "website-redesign",
  columnId = "column-0",
  title,
  dueDate,
  assigneeId = "ali",
  reference,
}: {
  id: string;
  projectId?: string;
  columnId?: string;
  title: string;
  dueDate: string | null;
  assigneeId?: string;
  reference: string;
}) {
  db.tasks.push({
    id,
    projectId,
    title,
    description: "",
    columnId,
    assigneeId,
    dueDate,
    completedAt: null,
    reference,
    priority: "HIGH",
    labels: [],
    assigneeIds: [assigneeId],
    checklist: [],
  });
}

function seedMyTasks() {
  const today = boardToday();
  for (const task of db.tasks) {
    task.assigneeId = "maya";
    task.assigneeIds = ["maya"];
  }
  const project = addProject();
  addTask({
    id: "my-overdue",
    title: "Overdue task",
    dueDate: addDays(today, -1),
    reference: "WEB-100",
  });
  addTask({
    id: "my-today",
    title: "Today's task",
    dueDate: today,
    reference: "WEB-101",
  });
  addTask({
    id: "my-upcoming",
    title: "Future task",
    dueDate: addDays(today, 1),
    reference: "WEB-102",
  });
  addTask({
    id: "my-undated",
    title: "Unscheduled task",
    dueDate: null,
    reference: "WEB-103",
  });
  addTask({
    id: "my-completed",
    title: "Completed task",
    columnId: "column-3",
    dueDate: today,
    reference: "WEB-104",
  });
  addTask({
    id: "other-user",
    title: "Other user's task",
    dueDate: today,
    assigneeId: "maya",
    reference: "WEB-105",
  });
  addTask({
    id: "second-project-task",
    projectId: project.id,
    columnId: "brand-todo",
    title: "Second project task",
    dueDate: today,
    reference: "BRAND-1",
  });
}

function addOtherWorkspaceTask() {
  const project = {
    id: "nimbus-planning",
    workspaceId: "nimbus-field",
    name: "Nimbus planning",
    key: "NIM",
    color: "#6965db",
    description: "Nimbus workspace tasks.",
    members: db.members,
    archived: false,
  };
  db.projects.push(project);
  db.columns.push(
    {
      id: "nimbus-todo",
      projectId: project.id,
      name: "In progress",
      position: 0,
      isDone: false,
    },
    {
      id: "nimbus-done",
      projectId: project.id,
      name: "Done",
      position: 1,
      isDone: true,
    },
  );
  addTask({
    id: "nimbus-task",
    projectId: project.id,
    columnId: "nimbus-todo",
    title: "Nimbus-only task",
    dueDate: boardToday(),
    reference: "NIM-1",
  });
}

function LocationProbe() {
  const location = useLocation();
  return (
    <output aria-label="Current location">
      {location.pathname}
      {location.search}
    </output>
  );
}

function show(path = "/w/atlas-studio/my-tasks") {
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={[path]}>
      <MyTasksProvider>
        <Link to="/w/nimbus-field/my-tasks">Switch workspace</Link>
        <Routes>
          <Route
            path="/w/:workspaceId/my-tasks"
            element={<MyTasksPage />}
          />
          <Route
            path="/projects/:projectId/tasks/:reference"
            element={
              <>
                <TaskDetailsPlaceholder />
                <LocationProbe />
              </>
            }
          />
        </Routes>
        <Link to="/w/atlas-studio/my-tasks">Return to Atlas</Link>
        <Toast />
      </MyTasksProvider>
    </MemoryRouter>,
  );
  return user;
}

beforeAll(() => server.listen());
beforeAll(() => {
  server.events.on("request:start", ({ request }) => requests.push(request));
});
afterAll(() => server.close());
beforeEach(() => {
  resetDb();
  seedMyTasks();
  requests = [];
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});

describe("My Tasks", () => {
  it("groups open assigned tasks across projects and counts only overdue and today in the sidebar", async () => {
    show();

    expect(await screen.findByRole("heading", { name: "Overdue (1)" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Today (2)" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Upcoming (2)" })).toBeTruthy();
    expect(screen.getAllByText("Website redesign").length).toBeGreaterThan(1);
    expect(screen.getAllByText("Brand campaign").length).toBeGreaterThan(1);
    expect(screen.queryByText("Completed task")).toBeNull();
    expect(screen.queryByText("Other user's task")).toBeNull();
    expect(screen.getByTestId("my-tasks-overdue-count").textContent).toBe("3");
    expect(requestCount("/api/v1/me")).toBe(1);

    const upcoming = within(
      screen.getByRole("region", { name: "Upcoming tasks" }),
    ).getAllByRole("listitem");
    expect(upcoming[0].textContent).toContain("Future task");
    expect(upcoming[1].textContent).toContain("Unscheduled task");
  });

  it("moves completed tasks into their project Done column and removes them immediately", async () => {
    const user = show();
    await screen.findByRole("heading", { name: "Overdue (1)" });

    await user.click(
      screen.getByRole("button", { name: "Mark WEB-100 complete" }),
    );

    await waitFor(() => {
      expect(db.tasks.find((task) => task.id === "my-overdue")?.columnId).toBe(
        "column-3",
      );
      expect(screen.queryByText("Overdue task")).toBeNull();
      expect(screen.getByTestId("my-tasks-overdue-count").textContent).toBe("2");
    });
  });

  it("restores a task and displays the API error when completion fails", async () => {
    const user = show();
    await screen.findByRole("heading", { name: "Overdue (1)" });
    server.use(
      http.post("http://localhost/api/v1/tasks/:taskId/move", () =>
        HttpResponse.json(
          { error: { code: "CONFLICT", message: "Move was rejected." } },
          { status: 409 },
        ),
      ),
    );

    await user.click(
      screen.getByRole("button", { name: "Mark WEB-100 complete" }),
    );

    expect(await screen.findByText("Move was rejected.")).toBeTruthy();
    expect(screen.getByText("Overdue task")).toBeTruthy();
    expect(db.tasks.find((task) => task.id === "my-overdue")?.columnId).toBe(
      "column-0",
    );
    expect(screen.getByTestId("my-tasks-overdue-count").textContent).toBe("3");
  });

  it("navigates to the task detail route for the task's project and reference", async () => {
    const user = show();
    await screen.findByRole("heading", { name: "Overdue (1)" });

    await user.click(
      screen.getByRole("link", {
        name: "Open task BRAND-1: Second project task",
      }),
    );

    expect(await screen.findByText("Task details are coming soon")).toBeTruthy();
    expect(screen.getByLabelText("Current location").textContent).toBe(
      "/projects/brand-campaign/tasks/BRAND-1",
    );
  });

  it("integrates with the workspace route and opens the real task panel", async () => {
    window.history.replaceState({}, "", "/w/atlas-studio/my-tasks");
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole("heading", { name: "Overdue (1)" });
    await user.click(
      screen.getByRole("link", {
        name: "Open task BRAND-1: Second project task",
      }),
    );

    await screen.findByRole("dialog");
    expect(window.location.pathname).toBe(
      "/projects/brand-campaign/tasks/BRAND-1",
    );
  });

  it("refreshes the sidebar count when task data changes elsewhere", async () => {
    show();
    await screen.findByRole("heading", { name: "Overdue (1)" });
    expect(screen.getByTestId("my-tasks-overdue-count").textContent).toBe("3");

    const task = db.tasks.find((candidate) => candidate.id === "my-overdue");
    if (!task) throw new Error("Expected test task was not seeded.");
    task.columnId = "column-3";
    window.dispatchEvent(new Event(TASKS_CHANGED_EVENT));

    await waitFor(() =>
      expect(screen.getByTestId("my-tasks-overdue-count").textContent).toBe("2"),
    );
  });

  it("adds and removes tasks from the list when their assignment changes", async () => {
    show();
    await screen.findByRole("heading", { name: "Overdue (1)" });
    expect(screen.queryByText("Other user's task")).toBeNull();

    const task = db.tasks.find((candidate) => candidate.id === "other-user");
    if (!task) throw new Error("Expected test task was not seeded.");
    task.assigneeId = "ali";
    task.assigneeIds = ["ali"];
    window.dispatchEvent(new Event(TASKS_CHANGED_EVENT));

    expect(await screen.findByText("Other user's task")).toBeTruthy();

    const overdueTask = db.tasks.find(
      (candidate) => candidate.id === "my-overdue",
    );
    if (!overdueTask) throw new Error("Expected overdue task was not seeded.");
    overdueTask.assigneeId = "omar";
    overdueTask.assigneeIds = ["omar"];
    window.dispatchEvent(new Event(TASKS_CHANGED_EVENT));

    await waitFor(() => {
      expect(screen.queryByText("Overdue task")).toBeNull();
      expect(
        screen.getByTestId("my-tasks-overdue-count").textContent,
      ).toBe("3");
    });
  });

  it("excludes archived projects without hiding active-project tasks", async () => {
    const archived = db.projects.find(
      (project) => project.id === "website-redesign",
    );
    if (!archived) throw new Error("Expected website project was not seeded.");
    archived.archived = true;

    show();

    expect(await screen.findByText("Second project task")).toBeTruthy();
    expect(screen.queryByText("Overdue task")).toBeNull();
    expect(screen.getByTestId("my-tasks-overdue-count").textContent).toBe("1");
  });

  it("hides the sidebar badge when there are no overdue or today's tasks", async () => {
    for (const task of db.tasks) {
      task.assigneeId = "omar";
      task.assigneeIds = ["omar"];
    }

    show();

    expect(await screen.findByText("You're all caught up")).toBeTruthy();
    expect(screen.queryByTestId("my-tasks-overdue-count")).toBeNull();
  });

  it("switches workspace task caches without showing another workspace's tasks", async () => {
    addOtherWorkspaceTask();
    const user = show();
    await screen.findByRole("heading", { name: "Overdue (1)" });
    expect(requestCount("/api/v1/me")).toBe(1);

    await user.click(screen.getByRole("link", { name: "Switch workspace" }));
    expect(await screen.findByText("Nimbus-only task")).toBeTruthy();
    expect(screen.queryByText("Overdue task")).toBeNull();
    expect(screen.getByTestId("my-tasks-overdue-count").textContent).toBe("1");
    expect(requestCount("/api/v1/me")).toBe(2);

    await user.click(screen.getByRole("link", { name: "Return to Atlas" }));
    expect(await screen.findByText("Overdue task")).toBeTruthy();
    expect(screen.queryByText("Nimbus-only task")).toBeNull();
    expect(requestCount("/api/v1/me")).toBe(2);
  });

  it("shows loading, retryable API error, and friendly empty states", async () => {
    server.use(
      http.get("http://localhost/api/v1/me", async () => {
        await delay(50);
        return HttpResponse.json({ data: db.members[0] });
      }),
    );
    show();
    expect(
      await screen.findByRole("status", { name: "Loading my tasks" }),
    ).toBeTruthy();
    expect(screen.queryByTestId("my-tasks-overdue-count")).toBeNull();
    await screen.findByRole("heading", { name: "Overdue (1)" });

    cleanup();
    server.use(
      http.get("http://localhost/api/v1/me", () =>
        HttpResponse.json(
          { error: { code: "UNAVAILABLE", message: "Tasks are unavailable." } },
          { status: 503 },
        ),
      ),
    );
    show();
    expect(await screen.findByText("Tasks are unavailable.")).toBeTruthy();
    expect(screen.queryByTestId("my-tasks-overdue-count")).toBeNull();

    server.resetHandlers();
    await userEvent.setup().click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByRole("heading", { name: "Overdue (1)" });

    cleanup();
    for (const task of db.tasks) {
      task.assigneeId = "maya";
      task.assigneeIds = ["maya"];
    }
    show();
    expect(await screen.findByText("You're all caught up")).toBeTruthy();
  });
});
