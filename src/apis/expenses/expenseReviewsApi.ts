import { api } from "..";
import { expenseCsvMimeSchema, expenseFilterSchema, expenseRejectSchema } from "../../schemas/expenses/expenseValidation";
import type { ExpenseFilters } from "../../types/expenses";

export const approveExpense = (expenseId: string) =>
  api.request("/api/v1/expenses/{expenseId}/approve", "post", {
    params: { expenseId },
  });
export const rejectExpense = (expenseId: string, reason: string) =>
  api.request("/api/v1/expenses/{expenseId}/reject", "post", {
    params: { expenseId },
    body: expenseRejectSchema.parse({ reason }),
  });
export async function exportExpensesCsv(
  projectId: string,
  filters: ExpenseFilters,
  signal?: AbortSignal,
) {
  const blob = await api.request(
    "/api/v1/projects/{projectId}/expenses.csv",
    "get",
    {
      params: { projectId },
      query: expenseFilterSchema.parse(filters),
      responseType: "blob",
      signal,
    },
  );
  if (!expenseCsvMimeSchema.safeParse(blob.type).success)
    throw new Error(
      "The server did not return a CSV file. Try exporting again.",
    );
  return blob;
}

export function downloadExpensesCsv(blob: Blob, projectId: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `expenses-${projectId.replace(/[^a-zA-Z0-9_-]/g, "_")}.csv`;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
