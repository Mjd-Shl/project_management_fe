import { describe, expect, it } from "vitest";
import {
  amountToCents,
  centsToInput,
  expenseFormSchema,
  formatMoney,
  readExpenseFilters,
} from "../../src/services/expenses/expenseValidation";

describe("expense amounts and filters", () => {
  it.each([
    ["0.01", 1],
    ["0.29", 29],
    ["1", 100],
    ["1.1", 110],
    ["1234.56", 123456],
    [" 12.50 ", 1250],
  ])("converts %s exactly to %i cents", (value, cents) => {
    expect(amountToCents(String(value))).toBe(cents);
    expect(amountToCents(centsToInput(Number(cents)))).toBe(cents);
  });
  it.each([
    "0",
    "-1",
    "0.001",
    "1e3",
    "NaN",
    "Infinity",
    "1,000",
    "",
    ".",
    "9007199254740992",
  ])("rejects unsupported amountCents %s", (value) => {
    expect(() => amountToCents(value)).toThrow();
  });
  it("shows the project currency", () => {
    expect(formatMoney(12345, "EUR")).toBe("€123.45");
    expect(formatMoney(1, "USD")).toBe("$0.01");
  });
  it("validates required fields and calendar dates", () => {
    expect(
      expenseFormSchema.safeParse({
        amountCents: "12.50",
        category: "TRAVEL",
        spentOn: "2026-02-30",
        note: "Note",
      }).success,
    ).toBe(false);
    expect(
      expenseFormSchema.safeParse({
        amountCents: "12.50",
        category: "OTHER",
        spentOn: "2026-12-05",
        note: "   ",
      }).success,
    ).toBe(false);
  });
  it("reads all filters from shareable URL parameters", () => {
    const result = readExpenseFilters(
      new URLSearchParams(
        "status=pending&category=travel&from=2026-12-01&to=2026-12-31&loggedBy=ali&unrelated=keep",
      ),
    );
    expect(result.success && result.data).toEqual({
      status: "PENDING",
      category: "TRAVEL",
      from: "2026-12-01",
      to: "2026-12-31",
      loggedBy: "ali",
    });
  });
  it.each([
    "status=unknown",
    "category=bad",
    "from=invalid",
    "from=2026-12-10&to=2026-12-01",
  ])("rejects malformed URL filters %s", (query) => {
    expect(readExpenseFilters(new URLSearchParams(query)).success).toBe(false);
  });
});
