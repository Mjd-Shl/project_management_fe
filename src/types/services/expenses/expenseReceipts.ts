import type { z } from "zod";
import type { receiptSchema } from "../../../services/expenses/expenseReceipts";

export type Receipt = z.infer<typeof receiptSchema>;
