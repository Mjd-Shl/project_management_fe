import type { components } from "../schema";
import { db } from "./db";
import { centsToInput } from "../../services/expenseValidation";

// Quote every cell and neutralize spreadsheet formulas in user-supplied text.
const cell = (value: string) => {
  const text = /^[\s]*[=+\-@]/.test(value) ? "'" + value : value;
  return '"' + text.replaceAll('"', '""') + '"';
};
export function expenseCsv(rows: components["schemas"]["Expense"][]) {
  return (
    [
      [
        "Date",
        "Note",
        "Amount",
        "Currency",
        "Category",
        "Status",
        "Logged by",
        "Rejection reason",
      ],
      ...rows.map((row) => [
        row.spentOn,
        row.note,
        centsToInput(row.amountCents),
        row.currency,
        row.category,
        row.status,
        db.members.find((member) => member.id === row.createdById)?.name ??
          row.createdById,
        row.rejectionReason ?? "",
      ]),
    ]
      .map((row) => row.map(cell).join(","))
      .join("\r\n") + "\r\n"
  );
}
