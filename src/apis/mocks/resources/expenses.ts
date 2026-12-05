import { HttpResponse } from "msw";
import { z } from "zod";
import { db } from "../db";
import {
  body,
  endpoint,
  noContent,
  ok,
  paginate,
  refuse,
  requireProject,
} from "../helpers";
import {
  expenseCategories,
  expenseFilterSchema,
} from "../../../services/expenseValidation";
import { receiptSchema } from "../../../services/expenseReceipts";
const expenseInput = z
  .object({
    description: z.string().trim().min(1).max(2000),
    amount: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    date: z.iso.date(),
    category: z.enum(expenseCategories).default("other"),
    receipt: receiptSchema.nullable().optional(),
  })
  .strict();
function expense(id: string) {
  return (
    db.expenses.find((item) => item.id === id) ??
    refuse(404, "NOT_FOUND", "Expense not found.")
  );
}
function writable(projectId: string) {
  if (requireProject(projectId).archived)
    refuse(403, "FORBIDDEN", "Archived projects are read-only.");
}
function editable(id: string) {
  const item = expense(id);
  writable(item.projectId);
  if (item.createdById !== db.session.userId)
    refuse(403, "FORBIDDEN", "You can only change expenses you logged.");
  if (item.status !== "pending")
    refuse(409, "CONFLICT", "Only pending expenses can be changed.");
  return item;
}
function validateTotal(projectId: string, amount: number, replacing?: string) {
  const total =
    db.expenses
      .filter(
        (item) =>
          item.projectId === projectId &&
          item.status !== "rejected" &&
          item.id !== replacing,
      )
      .reduce((sum, item) => sum + BigInt(item.amount), 0n) + BigInt(amount);
  if (total > BigInt(Number.MAX_SAFE_INTEGER))
    refuse(
      400,
      "VALIDATION",
      "The expense would exceed the supported project total.",
    );
}
export const expenseHandlers = [
  endpoint(
    "get",
    "/api/v1/projects/{projectId}/expenses",
    ({ params, request }) => {
      requireProject(String(params.projectId));
      const query = new URL(request.url).searchParams;
      const filters = expenseFilterSchema.safeParse(
        Object.fromEntries(
          ["status", "category", "from", "to", "loggedBy"].map((key) => [
            key,
            query.get(key) || undefined,
          ]),
        ),
      );
      if (!filters.success)
        refuse(400, "VALIDATION", filters.error.issues[0].message);
      const all = db.expenses.filter(
        (item) => item.projectId === params.projectId,
      );
      const f = filters.data;
      const filtered = all
        .filter(
          (item) =>
            (!f.status || item.status === f.status) &&
            (!f.category || item.category === f.category) &&
            (!f.from || item.date >= f.from) &&
            (!f.to || item.date <= f.to) &&
            (!f.loggedBy || item.createdById === f.loggedBy),
        )
        .sort(
          (a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id),
        );
      const result = paginate(request, filtered);
      const total = (status: string) =>
        all
          .filter((item) => item.status === status)
          .reduce((sum, item) => sum + item.amount, 0);
      return HttpResponse.json({
        ...result,
        meta: {
          ...result.meta,
          summary: { approved: total("approved"), pending: total("pending") },
        },
      });
    },
  ),
  endpoint(
    "post",
    "/api/v1/projects/{projectId}/expenses",
    async ({ params, request }) => {
      const project = requireProject(String(params.projectId));
      writable(project.id);
      const input = await body(request, expenseInput);
      const budget = db.budgets.find((item) => item.projectId === project.id);
      if (!budget)
        refuse(
          409,
          "CONFLICT",
          "Configure a project budget and currency before logging expenses.",
        );
      const created = {
        ...input,
        receipt: input.receipt ?? null,
        id: crypto.randomUUID(),
        projectId: project.id,
        status: "pending" as const,
        createdById: db.session.userId,
        currency: budget.currency,
      };
      validateTotal(project.id, input.amount);
      db.expenses.push(created);
      return ok(created);
    },
  ),
  endpoint(
    "patch",
    "/api/v1/expenses/{expenseId}",
    async ({ params, request }) => {
      const item = editable(String(params.expenseId));
      const input = await body(request, expenseInput);
      validateTotal(item.projectId, input.amount, item.id);
      Object.assign(item, {
        ...input,
        receipt: input.receipt === undefined ? item.receipt : input.receipt,
      });
      return ok(item);
    },
  ),
  endpoint("delete", "/api/v1/expenses/{expenseId}", ({ params }) => {
    const item = editable(String(params.expenseId));
    db.expenses.splice(db.expenses.indexOf(item), 1);
    return noContent();
  }),
];
