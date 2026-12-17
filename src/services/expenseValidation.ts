import { z } from "zod";

export const expenseStatuses = ["PENDING", "APPROVED", "REJECTED"] as const;
export const expenseCategories = [
  "SOFTWARE",
  "HARDWARE",
  "TRAVEL",
  "CONTRACTORS",
  "MARKETING",
  "OTHER",
] as const;
export function amountToCents(value: string): number {
  if (value.trim().length > 24)
    throw new Error("Use an amount within the supported range.");
  if (!/^\d+(?:\.\d{1,2})?$/.test(value.trim()))
    throw new Error("Enter a positive amount with up to 2 decimal places.");
  const [whole, fraction = ""] = value.trim().split(".");
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  if (cents <= 0n || cents > BigInt(Number.MAX_SAFE_INTEGER))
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
  category: z.enum(expenseCategories, { error: "Choose a category." }),
  spentOn: z.iso.date({ error: "Enter a valid date." }),
  note: z
    .string()
    .trim()
    .min(1, "Enter a note.")
    .max(2000, "Use 2,000 characters or fewer."),
});
export const expenseFilterSchema = z
  .object({
    status: z.enum(expenseStatuses).optional(),
    category: z.enum(expenseCategories).optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    loggedBy: z.string().trim().min(1).optional(),
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: "The end date must be on or after the start date.",
    path: ["to"],
  });
export type ExpenseFilters = z.infer<typeof expenseFilterSchema>;
export const expenseFilterKeys = [
  "status",
  "category",
  "from",
  "to",
  "loggedBy",
] as const;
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
  reason: z.string().trim().min(1, "Enter a reason for rejecting this expense.").max(2000, "Use 2,000 characters or fewer."),
}).strict();
