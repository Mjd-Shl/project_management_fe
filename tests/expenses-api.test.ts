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
import {
  deleteExpense,
  listExpenses,
  loadExpenseContext,
  saveExpense,
} from "../src/services/expensesApi";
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
beforeEach(() => resetDb());
afterEach(() => server.resetHandlers());
const input = {
  description: "Project expense",
  amount: 1234,
  category: "office" as const,
  date: "2026-12-05",
  receipt: null,
};
describe("TL-141 expense API/MSW integration", () => {
  it("loads context independently of board tasks and columns", async () => {
    const result = await loadExpenseContext("website-redesign");
    expect(result).toMatchObject({
      project: { id: "website-redesign" },
      user: { id: "ali" },
      budget: { currency: "USD", amount: 15000 },
      canEdit: true,
    });
  });
  it("refuses missing projects", async () => {
    await expect(loadExpenseContext("missing")).rejects.toThrow(
      "Project not found.",
    );
  });
  it("supports missing budgets without assuming a currency", async () => {
    db.budgets = [];
    expect((await loadExpenseContext("website-redesign")).budget).toBeNull();
    await expect(
      saveExpense("website-redesign", null, input),
    ).rejects.toMatchObject({ status: 409 });
  });
  it("sets ownership, currency and pending status on create", async () => {
    const created = await saveExpense("website-redesign", null, input);
    expect(created).toMatchObject({
      ...input,
      createdById: "ali",
      currency: "USD",
      status: "pending",
    });
    expect(
      (await listExpenses("website-redesign", {})).rows.some(
        (item) => item.id === created.id,
      ),
    ).toBe(true);
  });
  it("resolves the existing mock session identity instead of hardcoding the current user", async () => {
    db.session.userId = "maya";
    expect((await loadExpenseContext("website-redesign")).user.id).toBe("maya");
    expect(
      (await saveExpense("website-redesign", null, input)).createdById,
    ).toBe("maya");
    await expect(
      saveExpense("website-redesign", "expense-1", input),
    ).rejects.toMatchObject({ status: 403 });
  });
  it("filters on every field and keeps budget aggregates independent of filtering", async () => {
    const result = await listExpenses("website-redesign", {
      status: "pending",
      category: "other",
      from: "2026-11-25",
      to: "2026-11-25",
      loggedBy: "ali",
    });
    expect(result.rows.map((item) => item.id)).toEqual(["expense-1"]);
    expect(result.summary).toEqual({ approved: 5120, pending: 3150 });
  });
  it("loads all pages of matching expenses", async () => {
    const template = db.expenses[0];
    db.expenses = Array.from({ length: 125 }, (_, index) => ({
      ...template,
      id: `expense-page-${index}`,
    }));
    expect((await listExpenses("website-redesign", {})).rows).toHaveLength(125);
  });
  it.each(["expense-2", "expense-4", "expense-5"])(
    "refuses edits and deletes for non-pending expense %s",
    async (id) => {
      const original = structuredClone(db.expenses);
      await expect(
        saveExpense("website-redesign", id, input),
      ).rejects.toMatchObject({ status: id === "expense-2" ? 403 : 409 });
      await expect(deleteExpense(id)).rejects.toMatchObject({
        status: id === "expense-2" ? 403 : 409,
      });
      expect(db.expenses).toEqual(original);
    },
  );
  it("rejects changing another member pending expense", async () => {
    await expect(
      saveExpense("website-redesign", "expense-3", input),
    ).rejects.toMatchObject({ status: 403 });
    await expect(deleteExpense("expense-3")).rejects.toMatchObject({
      status: 403,
    });
  });
  it("allows changing and deleting only the current member pending expense", async () => {
    const changed = await saveExpense("website-redesign", "expense-1", input);
    expect(changed.amount).toBe(1234);
    await deleteExpense(changed.id);
    expect(db.expenses.some((item) => item.id === changed.id)).toBe(false);
  });
  it("rejects all Viewer mutations even outside the UI", async () => {
    db.session.role = "Viewer";
    expect((await loadExpenseContext("website-redesign")).canEdit).toBe(false);
    await expect(
      saveExpense("website-redesign", null, input),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      saveExpense("website-redesign", "expense-1", input),
    ).rejects.toMatchObject({ status: 403 });
    await expect(deleteExpense("expense-1")).rejects.toMatchObject({
      status: 403,
    });
  });
  it("keeps archived project expenses read-only", async () => {
    db.projects[0].archived = true;
    expect((await loadExpenseContext("website-redesign")).canEdit).toBe(false);
    await expect(
      saveExpense("website-redesign", null, input),
    ).rejects.toMatchObject({ status: 403 });
    await expect(deleteExpense("expense-1")).rejects.toMatchObject({
      status: 403,
    });
  });
  it.each([0, -1, 1.25, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid amount %s without creating a record",
    async (amount) => {
      const before = db.expenses.length;
      await expect(
        saveExpense("website-redesign", null, { ...input, amount }),
      ).rejects.toMatchObject({ status: 400 });
      expect(db.expenses).toHaveLength(before);
    },
  );
  it("rejects forged ownership and status", async () => {
    const response = await fetch(
      "http://localhost/api/v1/projects/website-redesign/expenses",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...input,
          status: "approved",
          createdById: "maya",
        }),
      },
    );
    expect(response.status).toBe(400);
  });
  it("validates receipt payloads again at the mock boundary", async () => {
    const response = await fetch(
      "http://localhost/api/v1/projects/website-redesign/expenses",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...input,
          receipt: {
            name: "fake.png",
            mimeType: "image/png",
            size: 3,
            dataUrl: "data:image/png;base64,YmFk",
          },
        }),
      },
    );
    expect(response.status).toBe(400);
  });
  it("rejects reversed date filters at the mock boundary", async () => {
    await expect(
      listExpenses("website-redesign", {
        from: "2026-12-31",
        to: "2026-12-01",
      }),
    ).rejects.toMatchObject({ status: 400 });
  });
});
