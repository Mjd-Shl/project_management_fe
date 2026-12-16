import type { z } from "zod";
import type { expenseFilterSchema } from "../../../services/expenses/expenseValidation";

export type ExpenseFilters = z.infer<typeof expenseFilterSchema>;
