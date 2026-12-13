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
import { setupServer } from "msw/node";
import { handlers } from "../src/apis/mocks/handlers";
import { db, resetDb } from "../src/apis/mocks/db";
import { api } from "../src/apis";
import {
  approveExpense,
  rejectExpense,
  exportExpensesCsv,
} from "../src/services/expenseReviewsApi";
import { listExpenses } from "../src/services/expensesApi";
import {
  loadNotifications,
  markNotificationRead,
} from "../src/services/notificationsApi";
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
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterAll(() => server.close());
beforeEach(resetDb);
afterEach(() => server.resetHandlers());
const project = "website-redesign";
describe("TL-142 review permissions and persistence", () => {
  it.each(["Member", "Viewer"] as const)(
    "denies review and export for %s, including direct API requests",
    async (role) => {
      db.session.role = role;
      expect((await listExpenses(project, {})).permissions).toEqual({
        canReview: false,
        canExport: false,
      });
      await expect(approveExpense("expense-1")).rejects.toMatchObject({
        status: 403,
      });
      await expect(
        rejectExpense("expense-1", "Not covered"),
      ).rejects.toMatchObject({ status: 403 });
      await expect(exportExpensesCsv(project, {})).rejects.toMatchObject({
        status: 403,
      });
      expect(db.expenses[0].status).toBe("PENDING");
    },
  );
  it.each(["Owner", "Admin"] as const)(
    "allows %s to approve, persists the result and recalculates totals",
    async (role) => {
      db.session.role = role;
      expect((await listExpenses(project, {})).permissions).toEqual({
        canReview: true,
        canExport: true,
      });
      await expect(approveExpense("expense-1")).resolves.toMatchObject({
        data: { status: "APPROVED" },
      });
      expect((await listExpenses(project, {})).summary).toEqual({
        approved: 62000,
        pending: 2700,
      });
      await expect(approveExpense("expense-1")).rejects.toMatchObject({
        status: 409,
      });
    },
  );
  it("requires a rejection reason on the API and keeps the trimmed reason", async () => {
    db.session.role = "Admin";
    await expect(
      api.request("/api/v1/expenses/{expenseId}/reject", "post", {
        params: { expenseId: "expense-1" },
        body: { reason: "   " },
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(db.expenses[0].status).toBe("PENDING");
    await rejectExpense("expense-1", "  Outside the project scope  ");
    expect(db.expenses[0]).toMatchObject({
      status: "REJECTED",
      rejectionReason: "Outside the project scope",
    });
    expect((await listExpenses(project, {})).summary).toEqual({
      approved: 17000,
      pending: 2700,
    });
  });
  it("keeps archived projects read-only while allowing an authorized CSV export", async () => {
    db.session.role = "Owner";
    db.projects[0].archived = true;
    expect((await listExpenses(project, {})).permissions).toEqual({
      canReview: false,
      canExport: true,
    });
    await expect(approveExpense("expense-1")).rejects.toMatchObject({
      status: 403,
    });
    expect((await exportExpensesCsv(project, {})).type).toContain("text/csv");
  });
});
describe("TL-142 CSV and notifications", () => {
  it("exports only the current filter selection, independent of pagination", async () => {
    db.session.role = "Owner";
    const csv = await (
      await exportExpensesCsv(project, {
        status: "PENDING",
        category: "OTHER",
        from: "2026-11-01",
        to: "2026-12-01",
        loggedBy: "ali",
      })
    ).text();
    expect(csv).toContain('"User research incentives","450.00","USD"');
    expect(csv).not.toContain("Client meeting travel");
    expect(csv).not.toContain("Font license");
    expect(csv.split("\r\n").filter(Boolean)).toHaveLength(2);
  });
  it("exports all matching rows beyond the first page and escapes CSV and formulas", async () => {
    db.session.role = "Admin";
    db.expenses = Array.from({ length: 105 }, (_, index) => ({
      ...db.expenses[0],
      id: `csv-${index}`,
      note: index === 0 ? '=HYPERLINK("bad"),\nnext line' : `Expense ${index}`,
    }));
    const csv = await (
      await exportExpensesCsv(project, { status: "PENDING" })
    ).text();
    expect(csv).toContain("Expense 104");
    expect(csv).toContain(`"'=HYPERLINK(""bad""),\nnext line"`);
  });
  it("puts budget alerts in the ordinary notification feed and permits read updates for viewers", async () => {
    db.session.role = "Owner";
    db.budgets[0].amount = 70000;
    await approveExpense("expense-1");
    const feed = await loadNotifications();
    expect(feed.some((item) => item.kind === "GENERAL")).toBe(true);
    const alert = feed.find((item) => item.title.startsWith("Budget alert:"))!;
    expect(alert).toMatchObject({
      kind: "BUDGET_ALERT",
      projectId: project,
      readAt: null,
    });
    db.session.role = "Viewer";
    expect((await markNotificationRead(alert.id)).readAt).toBeTruthy();
    expect(
      (await loadNotifications()).find((item) => item.id === alert.id)?.readAt,
    ).toBeTruthy();
  });
  it("never lists or changes another person's notification", async () => {
    db.session.userId = "maya";
    expect(await loadNotifications()).toEqual([]);
    await expect(
      markNotificationRead("notification-budget"),
    ).rejects.toMatchObject({ status: 404 });
  });
});
