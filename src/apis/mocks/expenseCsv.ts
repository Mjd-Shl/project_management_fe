import { centsToInput } from "../../schemas/expenses/expenseValidation";
import type { Expense } from "../../types/expenses";
import { db } from "./db";

// Quote every cell and neutralize spreadsheet formulas in user-supplied text.
const cell = (value: string) => {
  const text = /^[\s]*[=+\-@]/.test(value) ? "'" + value : value;
  return '"' + text.replaceAll('"', '""') + '"';
};
export function expenseCsv(rows: Expense[]) {
  return (
    [
      [
        "Date",
        "Category",
        "Amount",
        "Currency",
        "Status",
        "Logged by",
        "Approved by",
        "Note",
      ],
      ...rows.map((row) => [
        row.spentOn,
        row.category,
        centsToInput(row.amountCents),
        row.currency,
        row.status,
        db.members.find((member) => member.id === row.createdById)?.name ??
          row.createdById,
        row.status === "APPROVED"
          ? db.members.find((member) => member.id === db.expenseApprovers[row.id])?.name ?? ""
          : "",
        row.note,
      ]),
    ]
      .map((row) => row.map(cell).join(","))
      .join("\r\n") + "\r\n"
  );
}
