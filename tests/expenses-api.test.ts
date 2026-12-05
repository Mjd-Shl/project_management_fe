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
  uploadExpenseReceipt,
  downloadExpenseReceipt,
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
  note: "Project expense",
  amountCents: 1234,
  category: "CONTRACTORS" as const,
  spentOn: "2026-12-05",
};
describe("TL-141 expense API/MSW integration", () => {
  it("loads context independently of board tasks and columns", async () => {
    const result = await loadExpenseContext("website-redesign");
    expect(result).toMatchObject({
      project: { id: "website-redesign" },
      user: { id: "ali" },
      budget: { currency: "USD", amount: 1500000 },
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
      status: "PENDING",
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
      status: "PENDING",
      category: "OTHER",
      from: "2026-11-25",
      to: "2026-11-25",
      loggedBy: "ali",
    });
    expect(result.rows.map((item) => item.id)).toEqual(["expense-1"]);
    expect(result.summary).toEqual({ approved: 17000, pending: 47700 });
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
    expect(changed.amountCents).toBe(1234);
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
    "rejects invalid amountCents %s without creating a record",
    async (amountCents) => {
      const before = db.expenses.length;
      await expect(
        saveExpense("website-redesign", null, { ...input, amountCents }),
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
          status: "APPROVED",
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
            dataUrl: "blob:receipt-YmFk",
          },
        }),
      },
    );
    expect(response.status).toBe(400);
  });
  it("rejects reversed spentOn filters at the mock boundary", async () => {
    await expect(
      listExpenses("website-redesign", {
        from: "2026-12-31",
        to: "2026-12-01",
      }),
    ).rejects.toMatchObject({ status: 400 });
  });
});

describe("TL-140 receipt endpoints", () => {
  const pdf = () =>
    new File(["%PDF-1.7\nreceipt"], "receipt.pdf", { type: "application/pdf" });
  it("uploads multipart content and leaves only small metadata in expense/list responses", async () => {
    const metadata = await uploadExpenseReceipt("expense-1", pdf());
    expect(metadata).toEqual({
      name: "receipt.pdf",
      mimeType: "application/pdf",
      size: 16,
    });
    const list = await listExpenses("website-redesign", {});
    const receipt = list.rows.find((item) => item.id === "expense-1")!.receipt;
    expect(receipt).toEqual(metadata);
    expect(JSON.stringify(list)).not.toContain("dataUrl");
    expect(JSON.stringify(list)).not.toContain("base64");
    expect(JSON.stringify(list)).not.toContain("%PDF");
    const file = await downloadExpenseReceipt("expense-1");
    expect(file).toBeInstanceOf(Blob);
    expect(file.type).toBe("application/pdf");
    expect(await file.text()).toBe("%PDF-1.7\nreceipt");
  });
  it("replaces one file without duplicating the expense", async () => {
    const before = db.expenses.length;
    await uploadExpenseReceipt("expense-1", pdf());
    await uploadExpenseReceipt(
      "expense-1",
      new File(["%PDF-1.7 replacement"], "updated.pdf", {
        type: "application/pdf",
      }),
    );
    expect(db.expenses).toHaveLength(before);
    expect(db.receiptFiles.size).toBe(1);
    expect(db.expenses[0].receipt?.name).toBe("updated.pdf");
  });
  it.each(["expense-2", "expense-3", "expense-4", "expense-5"])(
    "refuses uploads to non-owned/non-pending expense %s",
    async (id) => {
      await expect(uploadExpenseReceipt(id, pdf())).rejects.toMatchObject({
        status: id === "expense-2" || id === "expense-3" ? 403 : 409,
      });
      expect(db.receiptFiles.size).toBe(0);
    },
  );
  it("lets Viewers read authorized files but refuses uploads", async () => {
    await uploadExpenseReceipt("expense-1", pdf());
    db.session.role = "Viewer";
    expect(await (await downloadExpenseReceipt("expense-1")).text()).toContain(
      "%PDF",
    );
    await expect(
      uploadExpenseReceipt("expense-1", pdf()),
    ).rejects.toMatchObject({ status: 403 });
  });
  it("returns a typed error for a missing receipt instead of treating JSON as a blob", async () => {
    await expect(downloadExpenseReceipt("expense-1")).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });
  });
  it("validates actual bytes again for a direct multipart upload", async () => {
    const body = new FormData();
    body.append(
      "file",
      new File(["fake image"], "receipt.png", { type: "image/png" }),
    );
    const response = await fetch(
      "http://localhost/api/v1/expenses/expense-1/receipt",
      { method: "POST", body },
    );
    expect(response.status).toBe(400);
    expect(db.receiptFiles.size).toBe(0);
  });
  it("deleting an expense removes the separate file", async () => {
    await uploadExpenseReceipt("expense-1", pdf());
    await deleteExpense("expense-1");
    expect(db.receiptFiles.size).toBe(0);
  });
  it("resetting mock data resets separate receipts too", async () => {
    await uploadExpenseReceipt("expense-1", pdf());
    resetDb();
    expect(db.receiptFiles.size).toBe(0);
    expect(db.expenses[0].receipt).toBeNull();
  });
});
