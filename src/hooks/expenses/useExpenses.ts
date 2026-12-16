import { useEffect, useState } from "react";
import { listExpenses, loadExpenseContext } from "../../apis/expenses/expensesApi";
import type { ExpenseContextState, ExpenseListState } from "../../types/hooks/expenses/useExpenses";

import { readExpenseFilters } from "../../services/expenses/expenseValidation";
const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "Could not load expenses.";
export function useExpenses(projectId: string, query: string) {
  const [retry, setRetry] = useState(0);
  const [context, setContext] = useState<ExpenseContextState>({ data: null, error: "", loading: true });
  const filters = readExpenseFilters(new URLSearchParams(query));
  const key = JSON.stringify([projectId, query, retry]);
  const [list, setList] = useState<ExpenseListState>({
    key: "",
    rows: [],
    permissions: { canReview: false, canExport: false },
    summary: { approved: 0, pending: 0 },
    error: "",
    loading: true,
  });
  useEffect(() => {
    const controller = new AbortController();
    void loadExpenseContext(projectId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted)
          setContext({ data, error: "", loading: false });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setContext({ data: null, error: errorText(error), loading: false });
      });
    return () => controller.abort();
  }, [projectId, retry]);
  useEffect(() => {
    const controller = new AbortController();
    const parsed = readExpenseFilters(new URLSearchParams(query));
    if (!parsed.success) return () => controller.abort();
    void listExpenses(projectId, parsed.data, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted)
          setList({ key, ...result, error: "", loading: false });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setList({
            key,
            rows: [],
            permissions: { canReview: false, canExport: false },
            summary: { approved: 0, pending: 0 },
            error: errorText(error),
            loading: false,
          });
      });
    return () => controller.abort();
  }, [projectId, query, key]);
  return {
    context,
    filters,
    list:
      list.key === key
        ? list
        : {
            key,
            rows: [],
            permissions: { canReview: false, canExport: false },
            summary: { approved: 0, pending: 0 },
            error: "",
            loading: true,
          },
    reload: () => setRetry((value) => value + 1),
  };
}
