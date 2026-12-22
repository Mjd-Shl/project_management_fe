import { api } from "..";
import type { Expense, ExpenseContext, ExpenseInput, ExpensePermissions, ExpenseFilters } from "../../types/expenses";
import { ApiError } from "../client";

import { expenseListSchema, expenseSchema } from "../../schemas/expenses/expenseValidation";
import { budgetSchema } from "../../schemas/expenses/budgetSchema";
import { receiptSchema } from "../../schemas/expenses/receiptSchema";
import { readReceipt } from "../../services/expenses/expenseReceipts";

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
  if (budget && !budgetSchema.safeParse(budget).success)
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
  let permissions: ExpensePermissions = { canReview: false, canExport: false };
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
    const parsed = expenseListSchema.safeParse(result);
    if (!parsed.success) {
      const [section, field] = parsed.error.issues[0].path;
      if (section === "meta" && field === "summary")
        throw new Error("The budget summary is invalid.");
      throw new Error("The expense response is invalid. Please try again.");
    }
    rows.push(...parsed.data.data);
    const { permissions: pagePermissions, summary, totalPages } = parsed.data.meta;
    permissions = page === 1 ? pagePermissions : {
      canReview: permissions.canReview && pagePermissions.canReview,
      canExport: permissions.canExport && pagePermissions.canExport,
    };
    if (page >= totalPages) return { rows, summary, permissions };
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
