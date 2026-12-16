import type { Receipt } from "../../services/expenses/expenseReceipts";
import type { Expense, ExpenseContext } from "../../api/expenses/expensesApi";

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
