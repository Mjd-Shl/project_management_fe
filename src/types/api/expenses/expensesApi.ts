import type { components } from "../schema";
import type { ProjectShellData } from "../../layout/BoardLayout";

export type Expense = components["schemas"]["Expense"];

export type ExpenseInput = components["schemas"]["ExpenseInput"];

export type ExpenseContext = ProjectShellData & {
  user: components["schemas"]["Member"];
  budget: components["schemas"]["Budget"] | null;
};

export type ExpenseSummary = { approved: number; pending: number };
