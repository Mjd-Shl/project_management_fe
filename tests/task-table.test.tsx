// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { setupServer } from "msw/node";
import TaskTablePage, { TaskDetailsPlaceholder } from "../src/pages/project/TaskTablePage";
import { handlers } from "../src/apis/mocks/handlers";
import { db, resetDb } from "../src/apis/mocks/db";
import { boardToday } from "../src/services/boardApi";
import { filterAndSortTasks, readTaskTableQuery } from "../src/services/taskTable";
import type { BoardTask } from "../src/types/board";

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
function LocationProbe() {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <output aria-label="Current location">
        {location.pathname}
        {location.search}
      </output>
      <button type="button" aria-label="Test back" onClick={() => navigate(-1)} />
      <button type="button" aria-label="Test forward" onClick={() => navigate(1)} />
    </>
  );
}
function show(path = "/projects/website-redesign/tasks") {
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/projects/:projectId/tasks"
          element={
            <>
              <TaskTablePage />
              <LocationProbe />
            </>
          }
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
    </MemoryRouter>,
  );
  return user;
}
async function tableReady() {
  return screen.findByRole("table");
}

beforeAll(() => server.listen());
afterAll(() => server.close());
beforeEach(() => resetDb());
afterEach(() => {
  cleanup();
  server.resetHandlers();
});

describe("task table query and filtering", () => {
  it("combines assignee, label, priority, and overdue filters", () => {
    const tasks = db.tasks.map((task) => ({
      ...task,
      reference: task.reference!,
      priority: task.priority!,
      labels: task.labels!,
      assigneeIds: task.assigneeIds!,
      checklist: task.checklist!,
    })) as BoardTask[];
    tasks[0].dueDate = "2020-01-01";
    tasks[9].dueDate = "2020-01-01";
    const query = readTaskTableQuery(
      new URLSearchParams(
        "assignee=ali&label=Design&priority=high&due=overdue",
      ),
    );
    const matches = filterAndSortTasks(
      tasks,
      db.columns,
      db.members,
      query,
      "2026-12-05",
    );
    expect(matches.map((task) => task.reference)).toEqual(["WEB-18"]);
  });

  it("restores shared filters and sort, preserves unrelated parameters, and clears filters", async () => {
    const user = show(
      "/projects/website-redesign/tasks?assignee=ali&priority=high&sort=title&order=asc&view=compact",
    );
    await tableReady();
    expect(screen.getByText("WEB-18")).toBeTruthy();
    expect(screen.queryByText("WEB-19")).toBeNull();
    expect(screen.getByLabelText("Filter by assignee")).toHaveProperty(
      "value",
      "ali",
    );

    await user.click(screen.getByRole("button", { name: /Due Date/ }));
    await waitFor(() => {
      expect(screen.getByLabelText("Current location").textContent).toContain(
        "sort=dueDate",
      );
    });
    expect(screen.getByLabelText("Current location").textContent).toContain(
      "view=compact",
    );

    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => {
      const location = screen.getByLabelText("Current location").textContent;
      expect(location).not.toContain("assignee=");
      expect(location).not.toContain("priority=");
      expect(location).toContain("view=compact");
      expect(location).toContain("sort=dueDate");
      expect(location).toContain("order=asc");
    });
    expect(screen.getAllByRole("row")).toHaveLength(13);
  });

  it("updates search in the URL and offers a clear action for filtered empty results", async () => {
    const user = show();
    await tableReady();
    await user.type(
      screen.getByRole("searchbox", { name: "Search tasks" }),
      "does-not-exist",
    );
    expect(
      await screen.findByText("No tasks match these filters"),
    ).toBeTruthy();
    expect(screen.getByLabelText("Current location").textContent).toContain(
      "q=does-not-exist",
    );
    await user.click(screen.getAllByRole("button", { name: "Clear filters" })[1]);
    expect(await screen.findByRole("table")).toBeTruthy();
  });

  it("restores sorting through browser back and forward navigation", async () => {
    const user = show(
      "/projects/website-redesign/tasks?sort=title&order=asc&other=keep",
    );
    await tableReady();
    await user.click(screen.getByRole("button", { name: /Due Date/ }));
    await waitFor(() =>
      expect(screen.getByLabelText("Current location").textContent).toContain(
        "sort=dueDate",
      ),
    );
    await user.click(screen.getByRole("button", { name: "Test back" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Current location").textContent).toContain(
        "sort=title",
      ),
    );
    expect(screen.getByRole("columnheader", { name: /Task/ }).getAttribute("aria-sort")).toBe("ascending");
    await user.click(screen.getByRole("button", { name: "Test forward" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Current location").textContent).toContain(
        "sort=dueDate",
      ),
    );
    expect(screen.getByRole("columnheader", { name: /Due Date/ }).getAttribute("aria-sort")).toBe("ascending");
  });

  it("navigates from a task row to its reference route", async () => {
    const user = show();
    await tableReady();
    await user.click(screen.getByRole("row", { name: "Open task WEB-18: Audit existing pages" }));
    expect(
      await screen.findByText("Task details are coming soon"),
    ).toBeTruthy();
    expect(screen.getByLabelText("Current location").textContent).toBe(
      "/projects/website-redesign/tasks/WEB-18",
    );
  });

  it("filters tasks due this week using the current project data", async () => {
    db.tasks[0].dueDate = boardToday();
    const user = show();
    await tableReady();
    await user.selectOptions(screen.getByLabelText("Filter by due date"), "this-week");
    expect(screen.getByText("WEB-18")).toBeTruthy();
    expect(screen.getByLabelText("Current location").textContent).toContain(
      "due=this-week",
    );
  });

  it("keeps the table horizontally scrollable inside its constrained viewport", async () => {
    show();
    await tableReady();
    expect(screen.getByTestId("task-table-scroll").className).toContain(
      "min-w-0",
    );
    expect(screen.getByTestId("task-table-scroll").className).toContain(
      "overflow-auto",
    );
    expect(screen.getByRole("table").className).toContain("min-w-[820px]");
    expect(screen.getByRole("table").parentElement?.className).toContain(
      "overflow-x-auto",
    );
  });

  it("shows a project empty state when no tasks exist", async () => {
    db.tasks.splice(0);
    show();
    expect(await screen.findByText("No tasks yet")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });
});
