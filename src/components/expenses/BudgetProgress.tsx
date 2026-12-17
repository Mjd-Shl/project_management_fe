import type { BudgetProgressProps } from "../../types/components/expenses/BudgetProgress";
import { formatMoney } from "../../services/expenses/expenseValidation";

export function BudgetProgress({
  budget,
  approved,
  pending = 0,
  currency,
  label = "Budget committed",
}: BudgetProgressProps) {
  const committed = approved + pending;
  const valueText =
    pending > 0
      ? `${formatMoney(committed, currency)} approved or pending of ${formatMoney(budget, currency)}`
      : `${formatMoney(approved, currency)} approved of ${formatMoney(budget, currency)}`;
  const approvedWidth = budget
    ? Math.min(100, (approved / budget) * 100)
    : approved > 0
      ? 100
      : 0;
  const pendingWidth = budget
    ? Math.min(100 - approvedWidth, (pending / budget) * 100)
    : approved === 0 && pending > 0
      ? 100
      : 0;

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.max(1, budget)}
      aria-valuenow={Math.min(Math.max(1, budget), committed)}
      aria-valuetext={valueText}
      className="flex h-2 overflow-hidden rounded-full bg-surface-3"
    >
      <span
        className="h-full bg-positive"
        style={{ width: `${approvedWidth}%` }}
      />
      <span
        className="h-full bg-warning"
        style={{ width: `${pendingWidth}%` }}
      />
    </div>
  );
}
