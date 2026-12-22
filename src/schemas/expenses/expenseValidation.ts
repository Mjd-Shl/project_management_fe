import { z } from "zod";
import { currencySchema } from "../common/currencySchema";
import { receiptSchema } from "./receiptSchema";
import { expenseAmountSchema, expenseSummarySchema } from "./budgetSchema";

export const expenseStatuses = ["PENDING", "APPROVED", "REJECTED"] as const;
export const expenseCategories = [
  "SOFTWARE",
  "HARDWARE",
  "TRAVEL",
  "CONTRACTORS",
  "MARKETING",
  "OTHER",
] as const;
const statusSchema = z.enum(expenseStatuses);
const categorySchema = z.enum(expenseCategories, { error: "Choose a category." });
const spentOnSchema = z.iso.date({ error: "Enter a valid date." });
export const EXPENSE_TEXT_MAX_LENGTH = 2000;
const requiredText = (message: string) => z.string().trim().min(1, message)
  .max(EXPENSE_TEXT_MAX_LENGTH, `Use ${EXPENSE_TEXT_MAX_LENGTH.toLocaleString("en-US")} characters or fewer.`);

export const expenseInputSchema = z.strictObject({
  note: requiredText("Enter a note."),
  amountCents: expenseAmountSchema,
  spentOn: spentOnSchema,
  category: categorySchema.default("OTHER"),
});

export const expenseSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  note: z.string(),
  amountCents: expenseAmountSchema,
  spentOn: spentOnSchema,
  category: categorySchema,
  status: statusSchema,
  createdById: z.string(),
  currency: currencySchema,
  receipt: receiptSchema.nullable(),
  rejectReason: z.string().nullable().optional(),
});

export const expenseCsvMimeSchema = z.string().regex(/^text\/csv(?:;|$)/i);

const expensePermissionsSchema = z.object({
  canReview: z.boolean().catch(false),
  canExport: z.boolean().catch(false),
}).catch({ canReview: false, canExport: false });

export const expenseListSchema = z.object({
  data: z.array(expenseSchema),
  meta: z.object({
    totalPages: z.int().nonnegative(),
    permissions: expensePermissionsSchema,
    summary: expenseSummarySchema,
  }),
});

export function amountToCents(value: string): number {
  if (value.trim().length > 24)
    throw new Error("Use an amount within the supported range.");
  if (!/^\d+(?:\.\d{1,2})?$/.test(value.trim()))
    throw new Error("Enter a positive amount with up to 2 decimal places.");
  const [whole, fraction = ""] = value.trim().split(".");
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  if (!expenseAmountSchema.safeParse(Number(cents)).success)
    throw new Error(
      "Enter an amount greater than zero within the supported range.",
    );
  return Number(cents);
}
export const centsToInput = (cents: number) =>
  `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
export const formatMoney = (cents: number, currency: string) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
export const expenseFormSchema = z.object({
  amountCents: z.string().transform((value, context) => {
    try {
      return amountToCents(value);
    } catch (error) {
      context.addIssue({
        code: "custom",
        message: error instanceof Error ? error.message : "Invalid amount.",
      });
      return z.NEVER;
    }
  }),
  category: categorySchema,
  spentOn: spentOnSchema,
  note: expenseInputSchema.shape.note,
});
export const expenseFilterSchema = z
  .object({
    status: statusSchema.optional(),
    category: categorySchema.optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    loggedBy: z.string().trim().min(1).optional(),
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: "The end date must be on or after the start date.",
    path: ["to"],
  });

export const expenseFilterKeys = expenseFilterSchema.keyof().options;
export function readExpenseFilters(params: URLSearchParams) {
  return expenseFilterSchema.safeParse(
    Object.fromEntries(
      expenseFilterKeys.map((key) => [
        key,
        key === "status" || key === "category"
          ? params.get(key)?.toUpperCase() || undefined
          : params.get(key) || undefined,
      ]),
    ),
  );
}

export const expenseRejectSchema = z.object({
  reason: requiredText("Enter a reason for rejecting this expense."),
}).strict();
