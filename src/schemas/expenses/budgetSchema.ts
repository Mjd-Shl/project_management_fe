import { z } from "zod";
import { currencySchema } from "../common/currencySchema";

export const totalCentsSchema = z.int().nonnegative();
export const expenseAmountSchema = totalCentsSchema.positive();

export const budgetSchema = z.object({
  amount: totalCentsSchema,
  currency: currencySchema,
});

export const expenseSummarySchema = z.object({
  approved: totalCentsSchema,
  pending: totalCentsSchema,
}).refine(({ approved, pending }) => totalCentsSchema.safeParse(approved + pending).success);
