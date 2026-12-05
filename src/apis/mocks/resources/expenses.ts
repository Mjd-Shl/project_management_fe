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
export const expenseHandlers = [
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
            (!f.from || item.spentOn >= f.from) &&
            (!f.to || item.spentOn <= f.to) &&
            (!f.loggedBy || item.createdById === f.loggedBy),
        )
        .sort(
          (a, b) =>
            b.spentOn.localeCompare(a.spentOn) || a.id.localeCompare(b.id),
        );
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
