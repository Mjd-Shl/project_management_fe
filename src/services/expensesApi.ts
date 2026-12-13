import { api } from "../apis";
import { ApiError } from "../apis/client";
import type { components } from "../apis/schema";
import type { ProjectShellData } from "../layout/BoardLayout";
import { expenseCategories, expenseStatuses } from "./expenseValidation";
import type { ExpenseFilters } from "./expenseValidation";
import { readReceipt, receiptSchema } from "./expenseReceipts";
import { z } from "zod";
export type Expense = components["schemas"]["Expense"];
export type ExpenseInput = components["schemas"]["ExpenseInput"];
export type ExpenseContext = ProjectShellData & {
  user: components["schemas"]["Member"];
  budget: components["schemas"]["Budget"] | null;
};
const expenseSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  note: z.string(),
  amountCents: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  spentOn: z.iso.date(),
  category: z.enum(expenseCategories),
  status: z.enum(expenseStatuses),
  createdById: z.string(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  receipt: receiptSchema.nullable(),
  rejectReason: z.string().nullable().optional(),
});
function parseExpense(value: unknown): Expense {
  const parsed = expenseSchema.safeParse(value);
  if (!parsed.success)
    throw new Error("The expense response is invalid. Please try again.");
  return parsed.data;
}
export async function loadExpenseContext(
  projectId: string,
  signal?: AbortSignal,
): Promise<ExpenseContext> {
  // Resolve the workspace from the project itself; see loadBoard.
  const project = (
    await api.request("/api/v1/projects/{projectId}", "get", {
      params: { projectId },
      signal,
    })
  ).data;
  const workspaceId = project.workspaceId;
  const projects: ExpenseContext["projects"] = [];
  let canEdit: boolean;
  for (let page = 1; ; page++) {
    const result = await api.request(
      "/api/v1/workspaces/{workspaceId}/projects",
      "get",
      { params: { workspaceId }, query: { page, perPage: 100 }, signal },
    );
    projects.push(...result.data);
    canEdit = result.meta.permissions.canEdit;
    if (page >= result.meta.totalPages) break;
  }
  const [workspace, user, budget] = await Promise.all([
    api.request("/api/v1/workspaces/{workspaceId}", "get", {
      params: { workspaceId },
      signal,
    }),
    api.request("/api/v1/me", "get", { signal }),
    api
      .request("/api/v1/projects/{projectId}/budget", "get", {
        params: { projectId },
        signal,
      })
      .then((result) => result.data)
      .catch((error) => {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }),
  ]);
  if (
    budget &&
    (!Number.isSafeInteger(budget.amount) ||
      budget.amount < 0 ||
      !/^[A-Z]{3}$/.test(budget.currency))
  )
    throw new Error("The project budget is invalid.");
  return {
    project,
    projects,
    workspace: workspace.data,
    user: user.data,
    budget,
    canEdit: canEdit && !project.archived,
  };
}
export async function listExpenses(
  projectId: string,
  filters: ExpenseFilters,
  signal?: AbortSignal,
) {
  const rows: Expense[] = [];
  let summary: { approved: number; pending: number };
  let permissions = { canReview: false, canExport: false };
  for (let page = 1; ; page++) {
    const result = await api.request(
      "/api/v1/projects/{projectId}/expenses",
      "get",
      {
        params: { projectId },
        query: { ...filters, page, perPage: 100 },
        signal,
      },
    );
    if (!result.meta || !Array.isArray(result.data))
      throw new Error("The expense response is invalid. Please try again.");
    rows.push(...result.data.map(parseExpense));
    summary = result.meta.summary;
    const granted = result.meta.permissions;
    const pagePermissions = { canReview: granted?.canReview === true, canExport: granted?.canExport === true };
    permissions = page === 1 ? pagePermissions : {
      canReview: permissions.canReview && pagePermissions.canReview,
      canExport: permissions.canExport && pagePermissions.canExport,
    };
    if (
      !summary ||
      !Number.isSafeInteger(summary.approved + summary.pending) ||
      !Number.isSafeInteger(summary.approved) ||
      !Number.isSafeInteger(summary.pending) ||
      summary.approved < 0 ||
      summary.pending < 0
    )
      throw new Error("The budget summary is invalid.");
    if (page >= result.meta.totalPages) return { rows, summary, permissions };
  }
}
export const saveExpense = async (
  projectId: string,
  id: string | null,
  input: ExpenseInput,
) =>
  parseExpense(
    (id
      ? await api.request("/api/v1/expenses/{expenseId}", "patch", {
          params: { expenseId: id },
          body: input,
        })
      : await api.request("/api/v1/projects/{projectId}/expenses", "post", {
          params: { projectId },
          body: input,
        })
    ).data,
  );
export const deleteExpense = (expenseId: string) =>
  api.request("/api/v1/expenses/{expenseId}", "delete", {
    params: { expenseId },
  });

export async function uploadExpenseReceipt(expenseId: string, file: File) {
  await readReceipt(file);
  const body = new FormData();
  body.append("file", file, file.name);
  const result = await api.request(
    "/api/v1/expenses/{expenseId}/receipt",
    "post",
    { params: { expenseId }, body },
  );
  return receiptSchema.parse(result.data);
}
export const downloadExpenseReceipt = (
  expenseId: string,
  signal?: AbortSignal,
) =>
  api.request("/api/v1/expenses/{expenseId}/receipt", "get", {
    params: { expenseId },
    responseType: "blob",
    signal,
  });
