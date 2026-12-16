import type { Expense, ExpenseContext } from "../../api/expenses/expensesApi";

export type ExpenseContextState = {
  data: ExpenseContext | null;
  error: string;
  loading: boolean;
};

export type ExpenseListState = {
  key: string;
  rows: Expense[];
  permissions: { canReview: boolean; canExport: boolean };
  summary: { approved: number; pending: number };
  error: string;
  loading: boolean;
};
