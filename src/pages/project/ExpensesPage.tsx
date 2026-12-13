import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import {
  FileText,
  Plus,
  Pencil,
  Trash2,
  X,
  Receipt as ReceiptIcon,
} from "lucide-react";
import { toast } from "sonner";
import BoardLayout from "../../layout/BoardLayout";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { IconButton } from "../../components/ui/IconButton";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { Textarea } from "../../components/ui/Textarea";
import { Modal } from "../../components/ui/Modal";
import { EmptyState } from "../../components/ui/EmptyState";
import { Skeleton } from "../../components/ui/Skeleton";
import { ApiError } from "../../apis/client";
import { useExpenses } from "../../services/useExpenses";
import {
  saveExpense,
  deleteExpense,
  uploadExpenseReceipt,
  downloadExpenseReceipt,
} from "../../services/expensesApi";
import type { Expense, ExpenseContext } from "../../services/expensesApi";
import {
  centsToInput,
  formatMoney,
  expenseCategories,
  expenseStatuses,
  expenseFilterKeys,
  expenseFormSchema,
} from "../../services/expenseValidation";
import {
  approveExpense,
  rejectExpense,
  exportExpensesCsv,
  downloadExpensesCsv,
} from "../../services/expenseReviewsApi";
import { expenseRejectSchema } from "../../services/expenseValidation";
import { readReceipt } from "../../services/expenseReceipts";
import type { Receipt } from "../../services/expenseReceipts";
const label = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
const message = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "Could not save the expense. Try again.";
export default function ExpensesPage() {
  const { projectId = "" } = useParams();
  return <ExpensesContent key={projectId} projectId={projectId} />;
}
function ExpensesContent({ projectId }: { projectId: string }) {
  const [params, setParams] = useSearchParams();
  const page = useExpenses(projectId, params.toString());
  const { data, loading, error } = page.context;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | "new" | null>(null);
  const [deleting, setDeleting] = useState<Expense | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<{
    id: string;
    text: string;
  } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const reviewLock = useRef(false);
  const exportController = useRef<AbortController | null>(null);
  const query = params.toString();
  const mounted = useRef(true);
  useEffect(() => () => exportController.current?.abort(), [query]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    document.title = `${data?.project.name ?? "Project"} \u00b7 Expenses \u00b7 Taskline`;
  }, [data?.project.name]);
  function changeFilter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    setParams(next);
  }
  function clearFilters() {
    const next = new URLSearchParams(params);
    expenseFilterKeys.forEach((key) => next.delete(key));
    setParams(next);
  }
  async function remove() {
    if (!deleting || !data?.canEdit) return;
    setDeletingBusy(true);
    setDeleteError("");
    try {
      await deleteExpense(deleting.id);
      if (mounted.current) {
        setDeleting(null);
        page.reload();
        toast.success("Expense deleted.");
      }
    } catch (error) {
      if (mounted.current) setDeleteError(message(error));
    } finally {
      if (mounted.current) setDeletingBusy(false);
    }
  }
  async function review(expense: Expense, reject = false) {
    if (
      !page.list.permissions.canReview ||
      page.list.loading ||
      expense.status !== "PENDING" ||
      reviewLock.current
    )
      return;
    const parsed = reject ? expenseRejectSchema.safeParse({ reason }) : null;
    if (parsed && !parsed.success) {
      setReasonError(parsed.error.issues[0].message);
      return;
    }
    reviewLock.current = true;
    setReviewing(expense.id);
    setReviewError(null);
    setReasonError("");
    try {
      if (reject && parsed?.success)
        await rejectExpense(expense.id, parsed.data.reason);
      else await approveExpense(expense.id);
      if (mounted.current) {
        setRejecting(null);
        setReason("");
        page.reload();
        window.dispatchEvent(new Event("notifications:refresh"));
        toast.success(reject ? "Expense rejected." : "Expense approved.");
      }
    } catch (error) {
      if (mounted.current) {
        setReviewError({ id: expense.id, text: message(error) });
        if (error instanceof ApiError && [403, 409].includes(error.status))
          page.reload();
      }
    } finally {
      reviewLock.current = false;
      if (mounted.current) setReviewing(null);
    }
  }
  async function exportCsv() {
    if (
      !page.filters.success ||
      !page.list.permissions.canExport ||
      page.list.loading ||
      exportController.current
    )
      return;
    const controller = new AbortController();
    exportController.current = controller;
    setExporting(true);
    setExportError("");
    try {
      const blob = await exportExpensesCsv(
        projectId,
        page.filters.data,
        controller.signal,
      );
      if (mounted.current && !controller.signal.aborted)
        downloadExpensesCsv(blob, projectId);
    } catch (error) {
      if (mounted.current && !controller.signal.aborted)
        setExportError(message(error));
    } finally {
      if (exportController.current === controller) {
        exportController.current = null;
        if (mounted.current) setExporting(false);
      }
    }
  }
  const invalid = !page.filters.success
    ? page.filters.error.issues[0].message
    : "";
  const busy = page.list.loading;
  return (
    <BoardLayout data={data} view="Expenses">
      {loading ? (
        <div role="status" aria-label="Loading project" className="p-6">
          <Skeleton className="h-32 w-full" />
        </div>
      ) : !data ? (
        <EmptyState
          title="Could not load project"
          description={error}
          action={<Button onClick={page.reload}>Retry</Button>}
        />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="max-h-[45dvh] shrink-0 overflow-y-auto overscroll-contain border-b border-line bg-surface px-4 py-4 sm:max-h-none sm:overflow-visible sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="m-0! text-h2! font-semibold">Expenses</h2>
                <p className="mt-1 text-sm text-ink-3">
                  Track project spending and receipts.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {page.list.permissions.canExport && (
                  <Button
                    variant="secondary"
                    loading={exporting}
                    disabled={!!invalid || busy || !!reviewing}
                    onClick={() => void exportCsv()}
                  >
                    Export CSV
                  </Button>
                )}
                {data.canEdit && (
                  <Button
                    disabled={
                      !data.budget || !!invalid || deletingBusy || !!reviewing
                    }
                    onClick={() => setEditing("new")}
                  >
                    <Plus size={16} />
                    Log expense
                  </Button>
                )}
              </div>
            </div>
            {exportError && (
              <p role="alert" className="mt-2 text-sm text-negative">
                {exportError}
              </p>
            )}
            {page.list.permissions.canReview && (
              <Button
                className="mt-3"
                size="sm"
                variant="secondary"
                aria-pressed={params.get("status")?.toUpperCase() === "PENDING"}
                onClick={() =>
                  changeFilter(
                    "status",
                    params.get("status")?.toUpperCase() === "PENDING"
                      ? ""
                      : "PENDING",
                  )
                }
              >
                Waiting for approval
              </Button>
            )}
            <BudgetSummary
              data={data}
              summary={page.list.summary}
              loading={busy}
              unavailable={!!page.list.error || !!invalid}
            />
            <Button
              variant="secondary"
              size="sm"
              className="mt-3 sm:hidden!"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((value) => !value)}
            >
              Filters
            </Button>
            <div
              className={`${filtersOpen ? "grid" : "hidden"} mt-4 grid-cols-2 gap-3 sm:grid md:grid-cols-5`}
              role="search"
              aria-label="Filter expenses"
            >
              <Select
                label="Status"
                value={
                  page.filters.success
                    ? (page.filters.data.status ?? "")
                    : (params.get("status") ?? "")
                }
                onChange={(event) => changeFilter("status", event.target.value)}
                options={[
                  { value: "", label: "All statuses" },
                  ...expenseStatuses.map((value) => ({
                    value,
                    label:
                      value === "PENDING"
                        ? "Waiting for approval"
                        : label(value),
                  })),
                ]}
              />
              <Select
                label="Category"
                value={
                  page.filters.success
                    ? (page.filters.data.category ?? "")
                    : (params.get("category") ?? "")
                }
                onChange={(event) =>
                  changeFilter("category", event.target.value)
                }
                options={[
                  { value: "", label: "All categories" },
                  ...expenseCategories.map((value) => ({
                    value,
                    label: label(value),
                  })),
                ]}
              />
              <Input
                label="From date"
                type="date"
                value={params.get("from") ?? ""}
                onChange={(event) => changeFilter("from", event.target.value)}
              />
              <Input
                label="To date"
                type="date"
                value={params.get("to") ?? ""}
                onChange={(event) => changeFilter("to", event.target.value)}
              />
              <Select
                label="Logged by"
                value={params.get("loggedBy") ?? ""}
                onChange={(event) =>
                  changeFilter("loggedBy", event.target.value)
                }
                options={[
                  { value: "", label: "Everyone" },
                  ...data.project.members.map((member) => ({
                    value: member.id,
                    label: member.name,
                  })),
                ]}
              />
            </div>
            {expenseFilterKeys.some((key) => params.has(key)) && (
              <Button
                size="sm"
                variant="ghost"
                className="mt-2"
                onClick={clearFilters}
              >
                Clear filters
              </Button>
            )}
          </div>
          <section
            aria-label="Expense list"
            tabIndex={0}
            data-testid="expense-scroll"
            className="min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain px-4 py-4 sm:px-8"
          >
            {invalid ? (
              <EmptyState
                title="Check expense filters"
                description={invalid}
                action={<Button onClick={clearFilters}>Clear filters</Button>}
              />
            ) : busy ? (
              <div
                role="status"
                aria-label="Loading expenses"
                className="space-y-3"
              >
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-24 w-full" />
              </div>
            ) : page.list.error ? (
              <EmptyState
                title="Could not load expenses"
                description={page.list.error}
                action={<Button onClick={page.reload}>Retry</Button>}
              />
            ) : !page.list.rows.length ? (
              <EmptyState
                title="No expenses found"
                description={
                  expenseFilterKeys.some((key) => params.has(key))
                    ? "Try changing or clearing your filters."
                    : "Log the first expense to start tracking spending."
                }
              />
            ) : (
              <ul className="m-0 list-none space-y-3 p-0">
                {page.list.rows.map((expense) => {
                  const editable =
                    data.canEdit &&
                    expense.status === "PENDING" &&
                    expense.createdById === data.user.id;
                  return (
                    <li key={expense.id}>
                      <article
                        aria-label={expense.note}
                        className="flex flex-wrap items-start gap-3 rounded-card border border-line bg-surface p-4 shadow-card"
                      >
                        {expense.receipt ? (
                          <ReceiptPreview
                            receipt={expense.receipt}
                            expenseId={expense.id}
                          />
                        ) : (
                          <span
                            className="grid size-12 shrink-0 place-items-center rounded-control bg-surface-2 text-ink-3"
                            aria-hidden="true"
                          >
                            <ReceiptIcon size={20} />
                          </span>
                        )}
                        <div className="min-w-0 flex-1 basis-40">
                          <h3 className="m-0! break-words text-body! font-semibold">
                            {expense.note}
                          </h3>
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-3">
                            <span>{label(expense.category)}</span>
                            <span aria-hidden="true">
                              {String.fromCharCode(183)}
                            </span>
                            <time dateTime={expense.spentOn}>
                              {expense.spentOn}
                            </time>
                            <span aria-hidden="true">
                              {String.fromCharCode(183)}
                            </span>
                            <span>
                              {data.project.members.find(
                                (member) => member.id === expense.createdById,
                              )?.name ?? "Former member"}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <strong className="whitespace-nowrap text-body">
                            {formatMoney(expense.amountCents, expense.currency)}
                          </strong>
                          <Badge
                            variant={
                              expense.status === "APPROVED"
                                ? "success"
                                : expense.status === "REJECTED"
                                  ? "danger"
                                  : "warning"
                            }
                          >
                            {label(expense.status)}
                          </Badge>
                        </div>
                        {expense.rejectionReason && (
                          <p className="basis-full break-words text-sm text-ink-3">
                            <strong>Rejection reason:</strong>{" "}
                            {expense.rejectionReason}
                          </p>
                        )}
                        {page.list.permissions.canReview &&
                          expense.status === "PENDING" && (
                            <div className="flex shrink-0 gap-2">
                              <Button
                                size="sm"
                                loading={
                                  reviewing === expense.id &&
                                  rejecting !== expense.id
                                }
                                disabled={!!reviewing || deletingBusy}
                                onClick={() => void review(expense)}
                              >
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={!!reviewing || deletingBusy}
                                onClick={() => {
                                  setRejecting(expense.id);
                                  setReason("");
                                  setReasonError("");
                                  setReviewError(null);
                                }}
                              >
                                Reject
                              </Button>
                            </div>
                          )}
                        {page.list.permissions.canReview &&
                          rejecting === expense.id &&
                          expense.status === "PENDING" && (
                            <form
                              className="basis-full space-y-2 border-t border-line pt-3"
                              aria-label={`Reject ${expense.note}`}
                              onSubmit={(event) => {
                                event.preventDefault();
                                void review(expense, true);
                              }}
                            >
                              <Textarea
                                label="Rejection reason"
                                autoFocus
                                maxLength={2000}
                                value={reason}
                                disabled={!!reviewing}
                                onChange={(event) => {
                                  setReason(event.target.value);
                                  setReasonError("");
                                }}
                                error={reasonError}
                              />
                              {reasonError && (
                                <p
                                  role="alert"
                                  className="text-sm text-negative"
                                >
                                  {reasonError}
                                </p>
                              )}
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  variant="danger"
                                  type="submit"
                                  loading={reviewing === expense.id}
                                >
                                  Confirm rejection
                                </Button>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  disabled={!!reviewing}
                                  onClick={() => {
                                    setRejecting(null);
                                    setReasonError("");
                                  }}
                                >
                                  Cancel rejection
                                </Button>
                              </div>
                            </form>
                          )}
                        {reviewError?.id === expense.id && (
                          <p
                            role="alert"
                            className="basis-full text-sm text-negative"
                          >
                            {reviewError.text}
                          </p>
                        )}
                        {editable && (
                          <div className="flex shrink-0 gap-1">
                            <IconButton
                              size="sm"
                              icon={<Pencil size={15} />}
                              label={`Edit ${expense.note}`}
                              disabled={deletingBusy || !!reviewing}
                              onClick={() => setEditing(expense)}
                            />
                            <IconButton
                              size="sm"
                              icon={<Trash2 size={15} />}
                              label={`Delete ${expense.note}`}
                              disabled={deletingBusy || !!reviewing}
                              onClick={() => {
                                setDeleting(expense);
                                setDeleteError("");
                              }}
                            />
                          </div>
                        )}
                      </article>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          {editing && (
            <ExpenseForm
              key={editing === "new" ? "new" : editing.id}
              context={data}
              expense={editing === "new" ? null : editing}
              onClose={() => {
                setEditing(null);
                page.reload();
              }}
              onSaved={() => {
                setEditing(null);
                page.reload();
              }}
            />
          )}
          <Modal
            open={!!deleting}
            onOpenChange={(open) => {
              if (!open && !deletingBusy) setDeleting(null);
            }}
            title="Delete expense?"
            description={`Delete ${deleting?.note ?? "this expense"}? This cannot be undone.`}
            footer={
              <>
                <Button
                  variant="secondary"
                  disabled={deletingBusy}
                  onClick={() => setDeleting(null)}
                >
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  loading={deletingBusy}
                  onClick={() => void remove()}
                >
                  Delete expense
                </Button>
              </>
            }
          >
            {deleteError && (
              <p role="alert" className="text-sm text-negative">
                {deleteError}
              </p>
            )}
          </Modal>
        </div>
      )}
    </BoardLayout>
  );
}
function BudgetSummary({
  data,
  summary,
  loading,
  unavailable,
}: {
  data: ExpenseContext;
  summary: { approved: number; pending: number };
  loading: boolean;
  unavailable: boolean;
}) {
  if (!data.budget)
    return (
      <p
        role="status"
        className="mt-4 rounded-control bg-warning-soft p-3 text-sm text-warning"
      >
        No budget is configured. Set the project budget and currency before
        logging expenses.
      </p>
    );
  const budget = data.budget.amount,
    used = summary.approved + summary.pending,
    remaining = budget - used;
  const approvedWidth = budget
    ? Math.min(100, (summary.approved / budget) * 100)
    : summary.approved > 0
      ? 100
      : 0;
  const pendingWidth = budget
    ? Math.min(100 - approvedWidth, (summary.pending / budget) * 100)
    : summary.approved === 0 && summary.pending > 0
      ? 100
      : 0;
  const values = [
    ["Budget", budget],
    ["Approved", summary.approved],
    ["Pending", summary.pending],
    ["Remaining", remaining],
  ] as const;
  return (
    <section
      aria-label="Budget summary"
      className="mt-4 rounded-card border border-line bg-surface-2 p-4"
    >
      <dl className="m-0 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {values.map(([title, amountCents]) => (
          <div key={title}>
            <dt className="text-sm text-ink-3">{title}</dt>
            <dd
              className={`m-0 mt-1 font-semibold ${title === "Remaining" && amountCents < 0 ? "text-negative" : "text-ink"}`}
            >
              {title !== "Budget" && (loading || unavailable)
                ? "?"
                : formatMoney(amountCents, data.budget!.currency)}
            </dd>
          </div>
        ))}
      </dl>
      {!loading && !unavailable && (
        <>
          <div
            role="progressbar"
            aria-label="Budget committed"
            aria-valuemin={0}
            aria-valuemax={Math.max(1, budget)}
            aria-valuenow={Math.min(Math.max(1, budget), used)}
            aria-valuetext={`${formatMoney(used, data.budget.currency)} approved or pending of ${formatMoney(budget, data.budget.currency)}`}
            className="mt-3 flex h-2 overflow-hidden rounded-full bg-surface-3"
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
          <p className="mt-2 text-cap text-ink-3">
            Remaining excludes approved and pending expenses.
            {remaining < 0 ? " Project is over budget." : ""}
          </p>
        </>
      )}
    </section>
  );
}
function ReceiptPreview({
  receipt,
  expenseId,
  file,
}: {
  receipt: Receipt;
  expenseId?: string;
  file?: File;
}) {
  const node = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(
    () => typeof IntersectionObserver === "undefined",
  );
  const [retry, setRetry] = useState(0);
  const source =
    file ?? `${expenseId}:${receipt.name}:${receipt.size}:${receipt.mimeType}`;
  const [result, setResult] = useState<{
    source: File | string;
    url: string;
    error: string;
  } | null>(null);
  useEffect(() => {
    if (file || visible || !node.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "100px" },
    );
    observer.observe(node.current);
    return () => observer.disconnect();
  }, [file, visible]);
  useEffect(() => {
    if (!file && !visible) return;
    const controller = new AbortController();
    let url: string | undefined;
    let settled = false;
    void (
      file
        ? Promise.resolve(file)
        : downloadExpenseReceipt(expenseId!, controller.signal)
    )
      .then((blob) => {
        settled = true;
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(blob);
        setResult({ source, url, error: "" });
      })
      .catch(() => {
        settled = true;
        if (!controller.signal.aborted)
          setResult({ source, url: "", error: "Could not load receipt." });
      });
    return () => {
      if (!settled) controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [source, file, expenseId, retry, visible]);
  const current = result?.source === source ? result : null;
  return (
    <span ref={node} className="inline-flex shrink-0">
      {current?.error ? (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setRetry((value) => value + 1)}
        >
          Retry receipt
        </Button>
      ) : !current?.url ? (
        <span
          role="status"
          aria-label="Loading receipt"
          className="block size-12 animate-pulse rounded-control bg-surface-2"
        />
      ) : (
        <a
          href={current.url}
          download={receipt.name}
          aria-label={`Download ${receipt.name}`}
          className="inline-flex shrink-0 items-center gap-2 text-sm text-primary"
        >
          {receipt.mimeType.startsWith("image/") ? (
            <img
              src={current.url}
              alt={`Receipt ${receipt.name}`}
              className="size-12 rounded-control border border-line object-cover"
            />
          ) : (
            <span className="grid size-12 place-items-center rounded-control border border-line bg-surface-2">
              <FileText size={22} />
              <span className="sr-only">PDF receipt</span>
            </span>
          )}
        </a>
      )}
    </span>
  );
}
function ExpenseForm({
  context,
  expense,
  onClose,
  onSaved,
}: {
  context: ExpenseContext;
  expense: Expense | null;
  onClose: (changed?: boolean) => void;
  onSaved: () => void;
}) {
  const form = useForm<
    z.input<typeof expenseFormSchema>,
    unknown,
    z.output<typeof expenseFormSchema>
  >({
    resolver: zodResolver(expenseFormSchema),
    defaultValues: {
      amountCents: expense ? centsToInput(expense.amountCents) : "",
      category: expense?.category ?? "OTHER",
      spentOn: expense?.spentOn ?? new Date().toLocaleDateString("en-CA"),
      note: expense?.note ?? "",
    },
  });
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const receipt: Receipt | null = receiptFile
    ? {
        name: receiptFile.name,
        mimeType: receiptFile.type as Receipt["mimeType"],
        size: receiptFile.size,
      }
    : (expense?.receipt ?? null);
  const savedId = useRef(expense?.id ?? null);
  const [persisted, setPersisted] = useState(false);
  const [receiptError, setReceiptError] = useState("");
  const [reading, setReading] = useState(false);
  const readVersion = useRef(0);
  const saving = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const busy = form.formState.isSubmitting || reading;
  async function selectFile(file?: File) {
    if (!file) return;
    const version = ++readVersion.current;
    setReading(true);
    setReceiptError("");
    try {
      const result = await readReceipt(file);
      if (mounted.current && readVersion.current === version)
        setReceiptFile(result);
    } catch (error) {
      if (mounted.current && readVersion.current === version) {
        setReceiptFile(null);
        setReceiptError(message(error));
      }
    } finally {
      if (mounted.current && readVersion.current === version) setReading(false);
    }
  }
  async function submit(values: z.output<typeof expenseFormSchema>) {
    if (reading || receiptError || saving.current) return;
    saving.current = true;
    let fieldsSaved = false;
    try {
      const saved = await saveExpense(
        context.project.id,
        savedId.current,
        values,
      );
      savedId.current = saved.id;
      fieldsSaved = true;
      setPersisted(true);
      if (receiptFile) await uploadExpenseReceipt(saved.id, receiptFile);
      if (mounted.current) {
        toast.success(expense ? "Expense updated." : "Expense logged.");
        onSaved();
      }
    } catch (error) {
      if (!mounted.current) return;
      if (fieldsSaved) {
        form.setError("root", {
          message: `Expense saved. The receipt could not be uploaded: ${message(error)} Retry to upload it without creating another expense.`,
        });
        return;
      }
      let assigned = false;
      if (error instanceof ApiError && error.fields) {
        for (const [key, messages] of Object.entries(error.fields)) {
          if (["amountCents", "category", "spentOn", "note"].includes(key)) {
            form.setError(key as keyof z.input<typeof expenseFormSchema>, {
              message: Array.isArray(messages) ? messages[0] : messages,
            });
            assigned = true;
          }
        }
      }
      if (!assigned) form.setError("root", { message: message(error) });
    } finally {
      saving.current = false;
    }
  }
  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose(persisted);
      }}
      title={expense ? "Edit expense" : "Log expense"}
      description={`Amounts are entered in ${context.budget?.currency ?? expense?.currency ?? ""}.`}
      footer={
        <>
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => onClose(persisted)}
          >
            {persisted ? "Close" : "Cancel"}
          </Button>
          <Button
            type="submit"
            form="expense-form"
            loading={form.formState.isSubmitting}
            disabled={reading || !!receiptError}
          >
            Save expense
          </Button>
        </>
      }
    >
      <form
        id="expense-form"
        noValidate
        onSubmit={(event) => {
          void form.handleSubmit(submit)(event);
        }}
        className="space-y-4"
      >
        <Input
          label={`Amount (${context.budget?.currency ?? expense?.currency ?? ""})`}
          inputMode="decimal"
          placeholder="0.00"
          disabled={busy}
          {...form.register("amountCents")}
          error={form.formState.errors.amountCents?.message}
        />
        <Select
          label="Category"
          disabled={busy}
          {...form.register("category")}
          error={form.formState.errors.category?.message}
          options={expenseCategories.map((value) => ({
            value,
            label: label(value),
          }))}
        />
        <Input
          label="Date"
          type="date"
          disabled={busy}
          {...form.register("spentOn")}
          error={form.formState.errors.spentOn?.message}
        />
        <Textarea
          label="Note"
          maxLength={2000}
          disabled={busy}
          {...form.register("note")}
          error={form.formState.errors.note?.message}
        />
        <Input
          label="Receipt (optional)"
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf"
          disabled={busy}
          helperText="JPEG, PNG, WebP or PDF, up to 10 MB."
          error={receiptError}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            void selectFile(file);
          }}
        />
        {reading && (
          <p role="status" className="text-sm text-ink-3">
            Reading receipt...
          </p>
        )}
        {receipt && (
          <div className="flex items-center gap-3">
            <ReceiptPreview
              receipt={receipt}
              expenseId={expense?.id}
              file={receiptFile ?? undefined}
            />
            <span className="min-w-0 flex-1 break-all text-sm">
              {receipt.name}
            </span>
            {receiptFile && (
              <IconButton
                icon={<X size={16} />}
                label="Remove receipt"
                disabled={busy}
                onClick={() => {
                  readVersion.current++;
                  setReceiptFile(null);
                  setReceiptError("");
                }}
              />
            )}
          </div>
        )}
        {receiptError && (
          <Button size="sm" variant="ghost" onClick={() => setReceiptError("")}>
            Continue without receipt
          </Button>
        )}
        {form.formState.errors.root && (
          <p role="alert" className="text-sm text-negative">
            {form.formState.errors.root.message}
          </p>
        )}
      </form>
    </Modal>
  );
}
