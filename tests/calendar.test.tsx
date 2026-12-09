// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { setupServer } from "msw/node";
import CalendarPage from "../src/pages/project/CalendarPage";
import { TaskDetailsPlaceholder } from "../src/pages/project/TaskTablePage";
import { handlers } from "../src/apis/mocks/handlers";
import { db, resetDb } from "../src/apis/mocks/db";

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
    </>
  );
}

function showCalendar(path = "/projects/website-redesign/calendar?month=2026-12") {
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/projects/:projectId/calendar"
          element={
            <>
              <CalendarPage />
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

async function calendarReady(month = "December 2026") {
  return screen.findByRole("region", { name: `${month} calendar` });
}

beforeAll(() => server.listen());
afterAll(() => server.close());
beforeEach(() => resetDb());
afterEach(() => {
  cleanup();
  server.resetHandlers();
  vi.restoreAllMocks();
});

describe("project calendar", () => {
  it("places due tasks on their dates with the existing priority badge styling", async () => {
    db.tasks[0].dueDate = "2026-12-01";
    db.tasks[1].dueDate = "2026-12-01";
    showCalendar();

    const calendar = await calendarReady();
    const first = screen.getAllByRole("button", {
      name: "Open task WEB-18: Audit existing pages",
    })[0];
    expect(
      within(calendar)
        .getByLabelText("Tuesday, December 1, 2026")
        .contains(first),
    ).toBe(true);
    expect(
      within(calendar).getByLabelText("Thursday, December 31, 2026"),
    ).toBeTruthy();
    expect(
      within(calendar).queryByLabelText("Friday, January 1, 2027"),
    ).toBeNull();
    expect(within(first).getByText("High").className).toContain("bg-orange-soft");
    expect(
      within(calendar).getByRole("button", {
        name: "Open task WEB-19: Interview clients",
      }),
    ).toBeTruthy();
  });

  it("keeps all list filters and unrelated URL parameters while navigating months without refetching", async () => {
    const user = showCalendar(
      "/projects/website-redesign/calendar?month=2026-12&assignee=ali&label=Design&priority=HIGH&due=no-date&q=Audit&sort=title&order=desc&view=compact",
    );
    await calendarReady();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const callsBeforeNavigation = fetchSpy.mock.calls.length;

    await user.click(screen.getByRole("button", { name: "Next month" }));
    expect(await screen.findByRole("heading", { name: "January 2027" })).toBeTruthy();
    await waitFor(() => {
      const location = screen.getByLabelText("Current location").textContent ?? "";
      expect(location).toContain("month=2027-01");
      for (const parameter of [
        "assignee=ali",
        "label=Design",
        "priority=HIGH",
        "due=no-date",
        "q=Audit",
        "sort=title",
        "order=desc",
        "view=compact",
      ])
        expect(location).toContain(parameter);
    });
    expect(fetchSpy).toHaveBeenCalledTimes(callsBeforeNavigation);

    await user.click(screen.getByRole("button", { name: "Previous month" }));
    expect(await screen.findByRole("heading", { name: "December 2026" })).toBeTruthy();
    expect(screen.getByLabelText("Current location").textContent).toContain(
      "month=2026-12",
    );
  });

  it("shows undated tasks and a day-grouped small-screen list", async () => {
    db.tasks[0].dueDate = "2026-12-01";
    db.tasks[2].dueDate = null;
    showCalendar();

    const calendar = await calendarReady();
    expect(calendar.className).toContain("hidden");
    expect(
      screen.getByRole("region", { name: "Tasks grouped by day" }).className,
    ).toContain("xl:hidden");
    expect(screen.getByText("Tuesday, December 1")).toBeTruthy();
    expect(screen.getAllByRole("button", {
      name: "Open task WEB-20: Map navigation",
    })).toHaveLength(2);
    expect(
      screen.getByRole("complementary", { name: "Tasks without due dates" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("region", { name: "Tasks without due dates" }),
    ).toBeTruthy();
  });

  it("opens a task using the same task-details route as the list view", async () => {
    const user = showCalendar();
    await calendarReady();
    await user.click(
      screen.getAllByRole("button", {
        name: "Open task WEB-18: Audit existing pages",
      })[0],
    );

    expect(await screen.findByText("Task details are coming soon")).toBeTruthy();
    expect(screen.getByLabelText("Current location").textContent).toBe(
      "/projects/website-redesign/tasks/WEB-18",
    );
  });

  it("navigates across year boundaries and returns to the current month", async () => {
    const user = showCalendar("/projects/website-redesign/calendar?month=2027-01");
    await calendarReady("January 2027");
    await user.click(screen.getByRole("button", { name: "Previous month" }));
    expect(await screen.findByRole("heading", { name: "December 2026" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "This month" }));
    const expectedMonth = new Intl.DateTimeFormat("en-US", {
      month: "long",
      year: "numeric",
    }).format(new Date());
    expect(await screen.findByRole("heading", { name: expectedMonth })).toBeTruthy();
  });
});
