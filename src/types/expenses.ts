import type { receiptSchema } from "../services/expenses/expenseReceipts";
import type { expenseFilterSchema } from "../services/expenses/expenseValidation";
import type { components } from "./api/schema";
import type { ProjectShellData } from "./board";
import type { z } from "zod";

export type Expense = components["schemas"]["Expense"];

export type ExpenseInput = components["schemas"]["ExpenseInput"];

export type ExpenseContext = ProjectShellData & {
  user: components["schemas"]["Member"];
  budget: components["schemas"]["Budget"] | null;
};

export type ExpenseSummary = { approved: number; pending: number };

export type BudgetProgressProps = {
  budget: number;
  approved: number;
  pending?: number;
  currency: string;
  label?: string;
};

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

export type ExpensesContentProps = { projectId: string };

export type ExpenseDeleteTarget = {
  id: string;
  text: string;
};

export type BudgetSummaryProps = {
  data: ExpenseContext;
  summary: { approved: number; pending: number };
  loading: boolean;
  unavailable: boolean;
};

export type ReceiptPreviewProps = {
  receipt: Receipt;
  expenseId?: string;
  file?: File;
};

export type ReceiptPreviewState = {
  source: File | string;
  url: string;
  error: string;
};

export type ExpenseFormProps = {
  context: ExpenseContext;
  expense: Expense | null;
  onClose: (changed?: boolean) => void;
  onSaved: () => void;
};

export type Receipt = z.infer<typeof receiptSchema>;

export type ExpenseFilters = z.infer<typeof expenseFilterSchema>;
