import type { receiptSchema } from "../schemas/expenses/receiptSchema";
import type { expenseSummarySchema } from "../schemas/expenses/budgetSchema";
import type { Budget, WorkspaceMember } from "./api/apiTypes";
import type { expenseFilterSchema, expenseFormSchema } from "../schemas/expenses/expenseValidation";
import type { components } from "./api/schema";
import type { ProjectShellData } from "./board";
import type { z } from "zod";

export type Expense = components["schemas"]["Expense"];

export type ExpenseEditTarget = Expense | "new" | null;
export type ExpenseStatus = Expense["status"];
export type ExpenseReviewStatus = Exclude<ExpenseStatus, "PENDING">;

export type ExpenseInput = components["schemas"]["ExpenseInput"];

export type ExpensePermissions = { canReview: boolean; canExport: boolean };
export type ExpenseFormInput = z.input<typeof expenseFormSchema>;
export type ExpenseFormValues = z.output<typeof expenseFormSchema>;

export type ExpenseContext = ProjectShellData & {
  user: WorkspaceMember;
  budget: Budget | null;
};

export type ExpenseSummary = z.infer<typeof expenseSummarySchema>;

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
  permissions: ExpensePermissions;
  summary: ExpenseSummary;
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
  summary: ExpenseSummary;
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
