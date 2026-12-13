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
  readExpenseFilters,
  expenseRejectSchema,
} from "../../../services/expenseValidation";
import { expenseCsv } from "../expenseCsv";
import { readReceipt } from "../../../services/expenseReceipts";
const expenseInput = z
  .object({
    note: z.string().trim().min(1).max(2000),
    amountCents: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    spentOn: z.iso.date(),
    category: z.enum(expenseCategories).default("OTHER"),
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
  if (item.status !== "PENDING")
    refuse(409, "CONFLICT", "Only pending expenses can be changed.");
  return item;
}
function validateTotal(
  projectId: string,
  amountCents: number,
  replacing?: string,
) {
  const total =
    db.expenses
      .filter(
        (item) =>
          item.projectId === projectId &&
          item.status !== "REJECTED" &&
          item.id !== replacing,
      )
      .reduce((sum, item) => sum + BigInt(item.amountCents), 0n) +
    BigInt(amountCents);
  if (total > BigInt(Number.MAX_SAFE_INTEGER))
    refuse(
      400,
      "VALIDATION",
      "The expense would exceed the supported project total.",
    );
}
function reviewPermissions(projectId: string) {
  const reviewer = ["Owner", "Admin"].includes(db.session.role);
  return {
    canReview: reviewer && !requireProject(projectId).archived,
    canExport: reviewer,
  };
}
function selectedExpenses(projectId: string, request: Request) {
  requireProject(projectId);
  const filters = readExpenseFilters(new URL(request.url).searchParams);
  if (!filters.success)
    refuse(400, "VALIDATION", filters.error.issues[0].message);
  const f = filters.data;
  return db.expenses
    .filter(
      (item) =>
        item.projectId === projectId &&
        (!f.status || item.status === f.status) &&
        (!f.category || item.category === f.category) &&
        (!f.from || item.spentOn >= f.from) &&
        (!f.to || item.spentOn <= f.to) &&
        (!f.loggedBy || item.createdById === f.loggedBy),
    )
    .sort(
      (a, b) => b.spentOn.localeCompare(a.spentOn) || a.id.localeCompare(b.id),
    );
}
function review(id: string, status: "APPROVED" | "REJECTED", reason?: string) {
  if (!["Owner", "Admin"].includes(db.session.role))
    refuse(403, "FORBIDDEN", "Only owners and admins can review expenses.");
  const item = expense(id);
  writable(item.projectId);
  if (item.status !== "PENDING")
    refuse(
      409,
      "CONFLICT",
      "This expense has already been reviewed. Refresh the list.",
    );
  const approvedTotal = () =>
    db.expenses
      .filter(
        (row) => row.projectId === item.projectId && row.status === "APPROVED",
      )
      .reduce((sum, row) => sum + row.amountCents, 0);
  const before = approvedTotal();
  item.status = status;
  item.rejectionReason = reason ?? null;
  const project = requireProject(item.projectId);
  const budget = db.budgets.find((row) => row.projectId === item.projectId);
  const after = approvedTotal();
  const threshold =
    budget &&
    (after >= budget.amount && before < budget.amount
      ? 100
      : after >= budget.amount * 0.8 && before < budget.amount * 0.8
        ? 80
        : null);
  if (threshold)
    db.notifications.unshift({
      id: crypto.randomUUID(),
      recipientId: db.session.userId,
      kind: "BUDGET_ALERT",
      title: `Budget alert: ${project.name}`,
      message: `Approved expenses reached ${threshold}% of the project budget.`,
      projectId: project.id,
      createdAt: new Date().toISOString(),
      readAt: null,
    });
  return ok(item);
}
export const expenseHandlers = [
  endpoint("post", "/api/v1/expenses/{expenseId}/approve", ({ params }) =>
    review(String(params.expenseId), "APPROVED"),
  ),
  endpoint(
    "post",
    "/api/v1/expenses/{expenseId}/reject",
    async ({ params, request }) => {
      const input = await body(request, expenseRejectSchema);
      return review(String(params.expenseId), "REJECTED", input.reason);
    },
  ),
  endpoint(
    "get",
    "/api/v1/projects/{projectId}/expenses/export",
    ({ params, request }) => {
      const projectId = String(params.projectId);
      if (!reviewPermissions(projectId).canExport)
        refuse(403, "FORBIDDEN", "Only owners and admins can export expenses.");
      return new HttpResponse(
        expenseCsv(selectedExpenses(projectId, request)),
        {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": 'attachment; filename="expenses.csv"',
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
          },
        },
      );
    },
  ),
  endpoint(
    "post",
    "/api/v1/expenses/{expenseId}/receipt",
    async ({ params, request }) => {
      const id = String(params.expenseId);
      editable(id);
      let data: FormData;
      try {
        data = await request.formData();
      } catch {
        refuse(400, "VALIDATION", "Send the receipt as multipart form data.");
      }
      const file = data.get("file");
      if (
        !file ||
        typeof file === "string" ||
        typeof file.arrayBuffer !== "function"
      )
        refuse(400, "VALIDATION", "Choose one receipt file.");
      if (data.getAll("file").length !== 1)
        refuse(400, "VALIDATION", "Upload one receipt file at a time.");
      try {
        await readReceipt(file);
      } catch (error) {
        refuse(
          400,
          "VALIDATION",
          error instanceof Error ? error.message : "Invalid receipt.",
        );
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const item = editable(id);
      db.receiptFiles.set(id, { bytes, mimeType: file.type });
      item.receipt = {
        name: file.name,
        mimeType: file.type as NonNullable<typeof item.receipt>["mimeType"],
        size: file.size,
      };
      return ok(item.receipt);
    },
  ),
  endpoint("get", "/api/v1/expenses/{expenseId}/receipt", ({ params }) => {
    const item = expense(String(params.expenseId));
    requireProject(item.projectId);
    const file = db.receiptFiles.get(item.id);
    if (!file || !item.receipt) refuse(404, "NOT_FOUND", "Receipt not found.");
    return new HttpResponse(Uint8Array.from(file.bytes).buffer, {
      headers: {
        "Content-Type": file.mimeType,
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(item.receipt.name)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }),
  endpoint(
    "get",
    "/api/v1/projects/{projectId}/expenses",
    ({ params, request }) => {
      const projectId = String(params.projectId);
      const all = db.expenses.filter((item) => item.projectId === projectId);
      const filtered = selectedExpenses(projectId, request);
      const result = paginate(request, filtered);
      const total = (status: string) =>
        all
          .filter((item) => item.status === status)
          .reduce((sum, item) => sum + item.amountCents, 0);
      return HttpResponse.json({
        ...result,
        meta: {
          ...result.meta,
          summary: { approved: total("APPROVED"), pending: total("PENDING") },
          permissions: reviewPermissions(projectId),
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
        receipt: null,
        id: crypto.randomUUID(),
        projectId: project.id,
        status: "PENDING" as const,
        createdById: db.session.userId,
        currency: budget.currency,
      };
      validateTotal(project.id, input.amountCents);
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
      validateTotal(item.projectId, input.amountCents, item.id);
      Object.assign(item, {
        ...input,
      });
      return ok(item);
    },
  ),
  endpoint("delete", "/api/v1/expenses/{expenseId}", ({ params }) => {
    const item = editable(String(params.expenseId));
    db.expenses.splice(db.expenses.indexOf(item), 1);
    db.receiptFiles.delete(item.id);
    return noContent();
  }),
];
