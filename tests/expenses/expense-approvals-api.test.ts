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
import { api } from "../../src/apis";
import {
  approveExpense,
  exportExpensesCsv,
  rejectExpense,
} from "../../src/apis/expenses/expenseReviewsApi";
import { listExpenses } from "../../src/apis/expenses/expensesApi";
import { db, resetDb } from "../../src/apis/mocks/db";
import { handlers } from "../../src/apis/mocks/handlers";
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
      rejectReason: "Outside the project scope",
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
describe("TL-142 CSV", () => {
  it("exports the approving member and leaves unreviewed approvers blank", async () => {
    db.session.role = "Owner";
    const expense = db.expenses.find(item => item.status === "PENDING")!;
    await approveExpense(expense.id);
    const reviewer = db.members.find(member => member.id === db.session.userId)!;
    const csv = await (await exportExpensesCsv(project, { status: "APPROVED" })).text();
    expect(csv).toContain(`"${reviewer.name}","${expense.note}"`);
    const pending = await (await exportExpensesCsv(project, { status: "PENDING" })).text();
    expect(pending).toContain('"","Client meeting travel"');
  });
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
    expect(csv.split("\r\n")[0]).toBe('"Date","Category","Amount","Currency","Status","Logged by","Approved by","Note"');
    expect(csv).toContain('"OTHER","450.00","USD","PENDING"');
    expect(csv).toContain('"User research incentives"');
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
});
