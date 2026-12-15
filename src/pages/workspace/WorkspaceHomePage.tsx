import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import BoardLayout from "../../layout/BoardLayout";
import { ProjectCard } from "../../components/ProjectCard";
import { Avatar } from "../../components/ui/Avatar";
import { Badge } from "../../components/ui/Badge";
import { BudgetProgress } from "../../components/BudgetProgress";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Skeleton } from "../../components/ui/Skeleton";
import { fetchProjects, fetchWorkspaceMembers } from "../../services/projectsApi";
import type { WorkspaceMember } from "../../types/apiTypes";
import { useWorkspaces } from "../../services/workspaceContext";
import { boardToday, validBoardDate } from "../../services/boardApi";
import { taskDetailsPath, taskStatus } from "../../services/taskTable";
import {
  loadTaskCompletionDates,
  loadWorkspaceBudgetSummaries,
  loadWorkspaceDashboardTasks,
} from "../../services/workspaceDashboardApi";
import type { WorkspaceDashboardTask } from "../../services/workspaceDashboardApi";
import { formatMoney } from "../../services/expenseValidation";

type Resource<T> = {
  data: T | null;
  error: string;
  loading: boolean;
  retry: () => void;
};

function useResource<T>(
  key: string,
  load: (signal: AbortSignal) => Promise<T>,
  enabled = true,
  blockedError = "",
): Resource<T> {
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${key}:${attempt}`;
  const [state, setState] = useState<{
    key: string;
    data: T | null;
    error: string;
    loading: boolean;
  }>({ key: "", data: null, error: "", loading: true });

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void load(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted)
          setState({ key: requestKey, data, error: "", loading: false });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setState({
            key: requestKey,
            data: null,
            error:
              error instanceof Error
                ? error.message
                : "Something went wrong. Please try again.",
            loading: false,
          });
      });
    return () => controller.abort();
  }, [enabled, load, requestKey]);

  const current =
    state.key === requestKey
      ? state
      : {
          key: requestKey,
          data: null,
          error: "",
          loading: enabled,
        };
  return {
    data: current.data,
    error: current.error || (!enabled ? blockedError : ""),
    loading: enabled ? current.loading : !blockedError,
    retry: () => setAttempt((value) => value + 1),
  };
}

function dateOffset(date: string, days: number) {
  const result = new Date(`${date}T12:00:00`);
  result.setDate(result.getDate() + days);
  return `${result.getFullYear()}-${String(result.getMonth() + 1).padStart(2, "0")}-${String(result.getDate()).padStart(2, "0")}`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${value.slice(0, 10)}T12:00:00`));
}

function assignedIds(task: WorkspaceDashboardTask["task"]) {
  return task.assigneeIds.length
    ? task.assigneeIds
    : task.assigneeId
      ? [task.assigneeId]
      : [];
}

function openTasks(tasks: WorkspaceDashboardTask[]) {
  return tasks.filter((item) => taskStatus(item.column).variant !== "done");
}

function Panel({
  title,
  children,
  action,
  className = "",
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-label={title}
      className={`min-w-0 rounded-card border border-line bg-surface p-4 shadow-card sm:p-5 ${className}`}
    >
      <header className="mb-4 flex items-center justify-between gap-3">
        <h2 className="m-0! text-h2! font-semibold">{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}

function LoadingPanel({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading section" className="space-y-3">
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-8 w-full" />
      ))}
    </div>
  );
}

function ErrorPanel({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className="rounded-control bg-negative-soft p-3">
      <p className="m-0 text-sm text-negative">{message}</p>
      <Button className="mt-2" size="sm" variant="secondary" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

function StatCard({
  label,
  value,
  loading,
  error,
  onRetry,
}: {
  label: string;
  value: number;
  loading: boolean;
  error: string;
  onRetry: () => void;
}) {
  return (
    <article
      aria-label={label}
      className="min-w-0 rounded-card border border-line bg-surface p-4 shadow-card sm:p-5"
    >
      <h2 className="m-0 text-sm font-medium text-ink-3">{label}</h2>
      {loading ? (
        <Skeleton className="mt-3 h-8 w-20" />
      ) : error ? (
        <div role="alert" className="mt-2">
          <p className="m-0 text-sm text-negative">{error}</p>
          <Button className="mt-2" size="sm" variant="secondary" onClick={onRetry}>
            Retry
          </Button>
        </div>
      ) : (
        <p className="m-0 mt-2 text-title font-semibold tabular-nums text-ink">
          {value}
        </p>
      )}
    </article>
  );
}

function TaskRow({
  item,
  memberById,
  dateLabel,
  dashboardPath,
}: {
  item: WorkspaceDashboardTask;
  memberById: Map<string, WorkspaceMember>;
  dateLabel: string;
  dashboardPath: string;
}) {
  const assigneeIds = assignedIds(item.task);
  const names = assigneeIds
    .map((id) => memberById.get(id)?.name)
    .filter((name): name is string => !!name);
  const status = taskStatus(item.column);
  return (
    <Link
      to={taskDetailsPath(item.project.id, item.task.reference)}
      state={{ taskReturnTo: dashboardPath }}
      aria-label={`Open task ${item.task.reference}: ${item.task.title}`}
      className="flex min-w-0 items-start gap-3 rounded-control border border-line bg-surface px-3 py-3 transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-gold"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-ink">
          {item.task.title}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-cap text-ink-3">
          <span>{item.project.name}</span>
          <span aria-hidden="true">·</span>
          <span>
            {names.join(", ") ||
              (assigneeIds.length ? "Assignee unavailable" : "Unassigned")}
          </span>
          <span aria-hidden="true">·</span>
          <span>{dateLabel}</span>
        </span>
      </span>
      <span className="flex shrink-0 flex-wrap justify-end gap-1">
        <Badge variant={status.variant}>{status.label}</Badge>
        {item.task.priority && (
          <Badge variant={item.task.priority}>{item.task.priority}</Badge>
        )}
      </span>
    </Link>
  );
}

function WorkspaceHomeContent({ workspaceId }: { workspaceId: string }) {
  const { workspaces } = useWorkspaces();
  const workspace = workspaces.find((item) => item.id === workspaceId);
  const dashboardPath = `/w/${encodeURIComponent(workspaceId)}`;

  const loadProjects = useCallback(
    (signal: AbortSignal) =>
      fetchProjects(workspaceId, signal).then((result) => result.projects),
    [workspaceId],
  );
  const projects = useResource(`projects-${workspaceId}`, loadProjects);

  const loadMembers = useCallback(
    (signal: AbortSignal) => fetchWorkspaceMembers(workspaceId, signal),
    [workspaceId],
  );
  const members = useResource(`members-${workspaceId}`, loadMembers);

  const activeProjects = useMemo(
    () => projects.data?.filter((project) => !project.archived) ?? [],
    [projects.data],
  );
  const projectIds = activeProjects.map((project) => project.id).join(",");
  const loadTasks = useCallback(
    (signal: AbortSignal) =>
      loadWorkspaceDashboardTasks(activeProjects, signal),
    [activeProjects],
  );
  const tasksBlocked =
    projects.error && !projects.loading
      ? "Tasks could not be loaded because workspace projects are unavailable."
      : "";
  const tasks = useResource(
    `tasks-${workspaceId}-${projectIds}`,
    loadTasks,
    projects.data !== null,
    tasksBlocked,
  );

  const doneTasks = useMemo(
    () =>
      tasks.data?.filter(
        (item) => taskStatus(item.column).variant === "done",
      ) ?? [],
    [tasks.data],
  );
  const doneTaskIds = doneTasks.map(({ task }) => task.id).join(",");
  const loadCompletionDates = useCallback(
    (signal: AbortSignal) => loadTaskCompletionDates(doneTasks, signal),
    [doneTasks],
  );
  const completionBlocked =
    tasks.error && !tasks.loading
      ? "Completion dates could not be loaded because tasks are unavailable."
      : "";
  const completions = useResource(
    `completions-${workspaceId}-${doneTaskIds}`,
    loadCompletionDates,
    tasks.data !== null,
    completionBlocked,
  );

  const loadBudgets = useCallback(
    (signal: AbortSignal) =>
      loadWorkspaceBudgetSummaries(projects.data ?? [], signal),
    [projects.data],
  );
  const budgetBlocked =
    projects.error && !projects.loading
      ? "Budgets could not be loaded because workspace projects are unavailable."
      : "";
  const budgets = useResource(
    `budgets-${workspaceId}-${projectIds}`,
    loadBudgets,
    projects.data !== null,
    budgetBlocked,
  );

  const [showStatusTable, setShowStatusTable] = useState(false);
  const today = boardToday();
  const upcomingThrough = dateOffset(today, 7);
  const completedSince = dateOffset(today, -7);
  const taskRows = useMemo(() => tasks.data ?? [], [tasks.data]);
  const open = useMemo(() => openTasks(taskRows), [taskRows]);
  const overdue = useMemo(
    () =>
      open
        .filter(
          ({ task }) =>
            validBoardDate(task.dueDate) && task.dueDate < today,
        )
        .sort((a, b) => a.task.dueDate!.localeCompare(b.task.dueDate!)),
    [open, today],
  );
  const dueNextWeek = useMemo(
    () =>
      open.filter(
        ({ task }) =>
          validBoardDate(task.dueDate) &&
          task.dueDate >= today &&
          task.dueDate <= upcomingThrough,
      ).length,
    [open, today, upcomingThrough],
  );
  const completedLastWeek = useMemo(
    () =>
      doneTasks.filter(({ task }) => {
        const completedAt = completions.data?.[task.id];
        if (!completedAt) return false;
        const completedDate = completedAt.slice(0, 10);
        return completedDate >= completedSince && completedDate <= today;
      }).length,
    [completedSince, completions.data, doneTasks, today],
  );
  const statusCounts = useMemo(() => {
    const values = new Map<string, number>();
    for (const item of taskRows) {
      values.set(item.column.name, (values.get(item.column.name) ?? 0) + 1);
    }
    return [...values].map(([name, count]) => ({ name, count }));
  }, [taskRows]);
  const membersById = useMemo(
    () => new Map((members.data ?? []).map((member) => [member.id, member])),
    [members.data],
  );
  const memberTaskCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of open) {
      for (const memberId of assignedIds(item.task)) {
        counts.set(memberId, (counts.get(memberId) ?? 0) + 1);
      }
    }
    return counts;
  }, [open]);
  const recent = useMemo(
    () =>
      [...doneTasks].sort((a, b) => {
        const left = completions.data?.[a.task.id] ?? "";
        const right = completions.data?.[b.task.id] ?? "";
        return right.localeCompare(left) || a.task.title.localeCompare(b.task.title);
      }),
    [completions.data, doneTasks],
  );
  const projectList = activeProjects.slice(0, 6);
  const budgetRows = budgets.data ?? [];
  const workspaceShellData = workspace
    ? { workspace, projects: projects.data ?? [] }
    : null;
  const tasksError = tasks.error;
  const statsRetry = () => {
    tasks.retry();
    completions.retry();
  };

  useEffect(() => {
    document.title = `${workspace?.name ?? "Workspace"} · Dashboard · Taskline`;
  }, [workspace?.name]);

  return (
    <BoardLayout data={workspaceShellData} view="Dashboard">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-8 sm:py-7">
        <div className="mx-auto w-full max-w-[1280px]">
          <div className="mb-5">
            <p className="m-0 text-cap font-semibold tracking-wide text-ink-3 uppercase">
              WORKSPACE OVERVIEW
            </p>
            <h1 className="m-0 mt-1 text-title font-semibold tracking-[-.02em]">
              {workspace?.name ?? "Workspace"}
            </h1>
            <p className="m-0 mt-1 text-sm text-ink-3">
              A snapshot of tasks, projects, and budget activity.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Open tasks"
              value={open.length}
              loading={tasks.loading}
              error={tasksError}
              onRetry={tasks.retry}
            />
            <StatCard
              label="Overdue tasks"
              value={overdue.length}
              loading={tasks.loading}
              error={tasksError}
              onRetry={tasks.retry}
            />
            <StatCard
              label="Due in the next 7 days"
              value={dueNextWeek}
              loading={tasks.loading}
              error={tasksError}
              onRetry={tasks.retry}
            />
            <StatCard
              label="Completed in the last 7 days"
              value={completedLastWeek}
              loading={tasks.loading || completions.loading}
              error={tasksError || completions.error}
              onRetry={statsRetry}
            />
          </div>

          <div className="mt-4 grid min-w-0 gap-4 xl:grid-cols-2">
            <Panel
              title="Tasks by status"
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  aria-pressed={showStatusTable}
                  onClick={() => setShowStatusTable((value) => !value)}
                >
                  {showStatusTable ? "Show chart" : "Show as table"}
                </Button>
              }
            >
              {tasks.loading ? (
                <LoadingPanel rows={4} />
              ) : tasks.error ? (
                <ErrorPanel message={tasks.error} onRetry={tasks.retry} />
              ) : statusCounts.length === 0 ? (
                <EmptyState title="No tasks yet" description="Tasks will appear here when added to a project." />
              ) : showStatusTable ? (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <caption className="sr-only">Task distribution by status</caption>
                    <thead>
                      <tr className="border-b border-line text-ink-3">
                        <th scope="col" className="py-2 pr-3 font-medium">Status</th>
                        <th scope="col" className="py-2 text-right font-medium">Tasks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {statusCounts.map(({ name, count }) => (
                        <tr key={name} className="border-b border-line last:border-0">
                          <th scope="row" className="py-2 pr-3 font-medium text-ink">{name}</th>
                          <td className="py-2 text-right tabular-nums text-ink-2">{count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div role="img" aria-label="Task distribution by status">
                  <p className="sr-only">
                    {statusCounts.map(({ name, count }) => `${name}: ${count} tasks`).join(". ")}
                  </p>
                  <div className="space-y-3" aria-hidden="true">
                    {statusCounts.map(({ name, count }) => (
                      <div key={name} className="grid grid-cols-[minmax(0,1fr)_2rem] items-center gap-x-3 gap-y-1">
                        <span className="truncate text-sm text-ink-2">{name}</span>
                        <span className="text-right text-sm tabular-nums text-ink-3">{count}</span>
                        <span className="col-span-2 h-2 overflow-hidden rounded-full bg-surface-3">
                          <span
                            className="block h-full rounded-full bg-primary"
                            style={{ width: `${(count / Math.max(...statusCounts.map((item) => item.count))) * 100}%` }}
                          />
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Panel>

            <Panel title="Overdue tasks">
              {tasks.loading ? (
                <LoadingPanel />
              ) : tasks.error ? (
                <ErrorPanel message={tasks.error} onRetry={tasks.retry} />
              ) : overdue.length === 0 ? (
                <EmptyState title="No overdue tasks" description="You’re all caught up." />
              ) : (
                <div className="space-y-2">
                  {overdue.slice(0, 6).map((item) => (
                    <TaskRow
                      key={item.task.id}
                      item={item}
                      memberById={membersById}
                      dateLabel={`Due ${formatDate(item.task.dueDate!)}`}
                      dashboardPath={dashboardPath}
                    />
                  ))}
                </div>
              )}
            </Panel>

            <Panel title="Open tasks per member">
              {tasks.loading || members.loading ? (
                <LoadingPanel rows={4} />
              ) : tasks.error || members.error ? (
                <ErrorPanel
                  message={tasks.error || members.error}
                  onRetry={() => {
                    if (tasks.error) tasks.retry();
                    if (members.error) members.retry();
                  }}
                />
              ) : (members.data ?? []).length === 0 ? (
                <EmptyState title="No workspace members" description="Workspace members will appear here." />
              ) : (
                <ul className="m-0 divide-y divide-line p-0">
                  {(members.data ?? []).map((member) => (
                    <li key={member.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                      <Avatar name={member.name} src={member.avatarUrl ?? undefined} />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{member.name}</span>
                      <span className="text-sm tabular-nums text-ink-3">
                        {memberTaskCounts.get(member.id) ?? 0} open
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Recently completed">
              {tasks.loading || completions.loading ? (
                <LoadingPanel />
              ) : tasks.error || completions.error ? (
                <ErrorPanel
                  message={tasks.error || completions.error}
                  onRetry={statsRetry}
                />
              ) : recent.length === 0 ? (
                <EmptyState title="No completed tasks" description="Completed tasks will appear here." />
              ) : (
                <div className="space-y-2">
                  {recent.slice(0, 6).map((item) => {
                    const completedAt = completions.data?.[item.task.id] ?? null;
                    return (
                      <TaskRow
                        key={item.task.id}
                        item={item}
                        memberById={membersById}
                        dateLabel={completedAt ? `Completed ${formatDate(completedAt)}` : "Completion date unavailable"}
                        dashboardPath={dashboardPath}
                      />
                    );
                  })}
                </div>
              )}
            </Panel>

            <Panel
              title="Projects"
              className="xl:col-span-2"
              action={
                <Link
                  to={`${dashboardPath}/projects`}
                  className="inline-flex items-center gap-1 text-sm font-medium text-ink-2 hover:text-ink"
                >
                  All projects <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
              }
            >
              {projects.loading ? (
                <LoadingPanel rows={3} />
              ) : projects.error ? (
                <ErrorPanel message={projects.error} onRetry={projects.retry} />
              ) : projectList.length === 0 ? (
                <EmptyState title="No projects yet" description="Create a project to start organizing workspace work." />
              ) : (
                <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {projectList.map((project) => (
                    <ProjectCard
                      key={project.id}
                      project={project}
                      canEdit={false}
                      canArchive={false}
                      isBusy={false}
                      onEdit={() => {}}
                      onArchive={() => {}}
                    />
                  ))}
                </div>
              )}
            </Panel>

            <Panel title="Budgets" className="xl:col-span-2">
              {budgets.loading ? (
                <LoadingPanel rows={3} />
              ) : budgets.error ? (
                <ErrorPanel message={budgets.error} onRetry={budgets.retry} />
              ) : budgetRows.length === 0 ? (
                <EmptyState title="No project budgets" description="Projects with a configured budget will appear here." />
              ) : (
                <div className="grid min-w-0 gap-3 md:grid-cols-2">
                  {budgetRows.map((item) => {
                    const remaining = item.budget.amount - item.approved;
                    return (
                      <article key={item.project.id} className="min-w-0 rounded-card border border-line bg-surface-2 p-4">
                        <h3 className="m-0 truncate text-sm font-semibold">
                          <Link
                            className="hover:underline"
                            to={`/projects/${encodeURIComponent(item.project.id)}/board`}
                          >
                            {item.project.name}
                          </Link>
                        </h3>
                        <dl className="mt-3 grid grid-cols-2 gap-3">
                          <div>
                            <dt className="text-cap text-ink-3">Total approved budget</dt>
                            <dd className="m-0 mt-1 text-sm font-semibold text-ink">
                              {formatMoney(item.budget.amount, item.budget.currency)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-cap text-ink-3">Approved spend</dt>
                            <dd className="m-0 mt-1 text-sm font-semibold text-ink">
                              {formatMoney(item.approved, item.budget.currency)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-cap text-ink-3">Remaining budget</dt>
                            <dd className={`m-0 mt-1 text-sm font-semibold ${remaining < 0 ? "text-negative" : "text-ink"}`}>
                              {formatMoney(remaining, item.budget.currency)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-cap text-ink-3">Waiting for approval</dt>
                            <dd className="m-0 mt-1 text-sm font-semibold text-ink">
                              {item.pendingCount} {item.pendingCount === 1 ? "expense" : "expenses"}
                            </dd>
                          </div>
                        </dl>
                        <div className="mt-3">
                          <BudgetProgress
                            budget={item.budget.amount}
                            approved={item.approved}
                            currency={item.budget.currency}
                            label={`${item.project.name} approved budget progress`}
                          />
                        </div>
                        <p className="m-0 mt-2 text-cap text-ink-3">
                          Approved spend against total budget
                          {remaining < 0 ? ". Project is over budget." : "."}
                        </p>
                      </article>
                    );
                  })}
                </div>
              )}
            </Panel>
          </div>
        </div>
      </div>
    </BoardLayout>
  );
}

export default function WorkspaceHomePage() {
  const { workspaceId = "" } = useParams();
  return <WorkspaceHomeContent key={workspaceId} workspaceId={workspaceId} />;
}
