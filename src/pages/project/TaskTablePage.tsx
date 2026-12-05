import { useEffect, useMemo } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { AvatarGroup } from "../../components/ui/AvatarGroup";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { Skeleton } from "../../components/ui/Skeleton";
import BoardLayout from "../../layout/BoardLayout";
import { boardToday, validBoardDate } from "../../services/boardApi";
import {
  filterAndSortTasks,
  readTaskTableQuery,
  taskStatus,
} from "../../services/taskTable";
import type { TaskSort } from "../../services/taskTable";
import { useBoard } from "../../services/useBoard";
import type { BoardColumn, BoardTask } from "../../types/board";

const priorityOptions = [
  { value: "highest", label: "Highest" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
  { value: "lowest", label: "Lowest" },
];
const dueOptions = [
  { value: "", label: "Any time" },
  { value: "overdue", label: "Overdue" },
  { value: "this-week", label: "This week" },
  { value: "no-date", label: "No due date" },
];
const sortLabels: Record<TaskSort, string> = {
  title: "Task",
  status: "Status",
  assignee: "Assignees",
  priority: "Priority",
  dueDate: "Due Date",
};
const formatDate = (date: string) =>
  validBoardDate(date)
    ? new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(new Date(`${date}T12:00:00`))
    : "No due date";

function statusColumn(task: BoardTask, columns: BoardColumn[]) {
  return columns.find((column) => column.id === task.columnId);
}

function TaskRow({
  task,
  columns,
  members,
  onOpen,
}: {
  task: BoardTask;
  columns: BoardColumn[];
  members: { id: string; name: string; avatarUrl: string | null }[];
  onOpen: () => void;
}) {
  const column = statusColumn(task, columns);
  const status = taskStatus(column);
  const assignedIds = task.assigneeIds.length
    ? task.assigneeIds
    : task.assigneeId
      ? [task.assigneeId]
      : [];
  const assignees = assignedIds.flatMap((id) => {
    const member = members.find((candidate) => candidate.id === id);
    return member
      ? [{ ...member, src: member.avatarUrl ?? undefined }]
      : [];
  });
  const dueIsOverdue =
    validBoardDate(task.dueDate) &&
    task.dueDate < boardToday() &&
    !column?.isDone;

  return (
    <tr
      tabIndex={0}
      aria-label={`Open task ${task.reference}: ${task.title}`}
      onClick={(event) => {
        const target = event.target;
        if (
          target instanceof Element &&
          target.closest("a, button, input, select, textarea, [role=button]")
        )
          return;
        onOpen();
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
      className="cursor-pointer border-b border-line last:border-0 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-gold"
    >
      <td className="px-4 py-3.5">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-cap font-medium text-ink-3">{task.reference}</span>
          <span className="font-medium text-ink">{task.title}</span>
        </div>
      </td>
      <td className="whitespace-nowrap px-4 py-3.5">
        <Badge variant={status.variant}>{status.label}</Badge>
      </td>
      <td className="px-4 py-3.5">
        {assignees.length ? (
          <div className="flex items-center gap-2">
            <AvatarGroup users={assignees} size="sm" />
            <span className="text-sm text-ink-2">
              {assignees.length === 1
                ? assignees[0].name
                : `${assignees.length} people`}
            </span>
          </div>
        ) : (
          <span className="text-sm text-ink-3">Unassigned</span>
        )}
      </td>
      <td className="whitespace-nowrap px-4 py-3.5">
        <Badge variant={task.priority}>
          {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}
        </Badge>
      </td>
      <td className="whitespace-nowrap px-4 py-3.5">
        <span className={dueIsOverdue ? "text-negative" : "text-ink-2"}>
          {formatDate(task.dueDate ?? "")}
        </span>
      </td>
    </tr>
  );
}

export default function TaskTablePage() {
  const { projectId = "" } = useParams();
  const board = useBoard(projectId);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const query = useMemo(() => readTaskTableQuery(searchParams), [searchParams]);
  const { data } = board;
  const labels = useMemo(
    () =>
      [...new Set(data?.tasks.flatMap((task) => task.labels) ?? [])].sort(
        (a, b) => a.localeCompare(b),
      ),
    [data?.tasks],
  );
  const filteredTasks = useMemo(
    () =>
      data
        ? filterAndSortTasks(
            data.tasks,
            data.columns,
            data.project.members,
            query,
            boardToday(),
          )
        : [],
    [data, query],
  );
  const hasFilters = !!(
    query.assignee ||
    query.label ||
    query.priority ||
    query.due ||
    query.q
  );

  useEffect(() => {
    document.title = `${data?.project.name ?? "Project"} · Tasks · Taskline`;
  }, [data?.project.name]);

  function updateParam(name: string, value: string, replace = false) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(name, value);
    else next.delete(name);
    setSearchParams(next, { replace });
  }

  function clearFilters() {
    const next = new URLSearchParams(searchParams);
    ["assignee", "label", "priority", "due", "q"].forEach((key) =>
      next.delete(key),
    );
    setSearchParams(next);
  }

  function sortBy(sort: TaskSort) {
    const order =
      query.sort === sort && query.order === "asc" ? "desc" : "asc";
    const next = new URLSearchParams(searchParams);
    next.set("sort", sort);
    next.set("order", order);
    setSearchParams(next);
  }

  const sortHeader = (sort: TaskSort) => (
    <button
      type="button"
      onClick={() => sortBy(sort)}
      className="inline-flex items-center gap-1.5 whitespace-nowrap font-semibold text-ink-2 hover:text-ink"
    >
      {sortLabels[sort]}
      {query.sort === sort ? (
        query.order === "asc" ? (
          <ArrowUp size={14} aria-label="ascending" />
        ) : (
          <ArrowDown size={14} aria-label="descending" />
        )
      ) : (
        <ArrowUpDown size={14} className="opacity-40" aria-hidden="true" />
      )}
    </button>
  );

  return (
    <BoardLayout data={data} activeView="tasks">
      {board.loading ? (
        <div
          role="status"
          aria-label="Loading tasks"
          className="flex flex-col gap-3 p-5 sm:p-8"
        >
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : !data ? (
        <EmptyState
          title="Could not load tasks"
          description={board.error}
          action={<Button onClick={board.reload}>Retry</Button>}
        />
      ) : (
        <>
          <section
            aria-label="Task filters"
            className="flex shrink-0 flex-wrap items-end gap-3 border-b border-line bg-surface px-4 py-4 sm:px-8"
          >
            <div className="min-w-[210px] flex-1 sm:max-w-xs">
              <Input
                label="Search tasks"
                type="search"
                placeholder="Search title, reference, description"
                value={query.q}
                onChange={(event) => updateParam("q", event.target.value, true)}
              />
            </div>
            <div className="w-[calc(50%-0.375rem)] sm:w-40">
              <Select
                aria-label="Filter by assignee"
                options={[
                  { value: "", label: "All assignees" },
                  ...data.project.members.map((member) => ({
                    value: member.id,
                    label: member.name,
                  })),
                ]}
                value={query.assignee}
                onChange={(event) => updateParam("assignee", event.target.value)}
              />
            </div>
            <div className="w-[calc(50%-0.375rem)] sm:w-36">
              <Select
                aria-label="Filter by label"
                options={[
                  { value: "", label: "All labels" },
                  ...labels.map((label) => ({ value: label, label })),
                ]}
                value={query.label}
                onChange={(event) => updateParam("label", event.target.value)}
              />
            </div>
            <div className="w-[calc(50%-0.375rem)] sm:w-36">
              <Select
                aria-label="Filter by priority"
                options={[
                  { value: "", label: "All priorities" },
                  ...priorityOptions,
                ]}
                value={query.priority}
                onChange={(event) => updateParam("priority", event.target.value)}
              />
            </div>
            <div className="w-[calc(50%-0.375rem)] sm:w-36">
              <Select
                aria-label="Filter by due date"
                options={dueOptions}
                value={query.due}
                onChange={(event) => updateParam("due", event.target.value)}
              />
            </div>
            {hasFilters && (
              <Button
                variant="ghost"
                size="sm"
                className="mb-0.5"
                onClick={clearFilters}
              >
                Clear filters
              </Button>
            )}
          </section>
          {data.tasks.length === 0 ? (
            <div className="grid min-h-0 flex-1 place-items-center">
              <EmptyState
                title="No tasks yet"
                description="Tasks added to this project will appear here."
              />
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="grid min-h-0 flex-1 place-items-center">
              <EmptyState
                title="No tasks match these filters"
                description="Try adjusting your search or filters."
                action={
                  <Button variant="secondary" onClick={clearFilters}>
                    Clear filters
                  </Button>
                }
              />
            </div>
          ) : (
            <div
              className="min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain px-4 pb-6 sm:px-8"
              data-testid="task-table-scroll"
            >
              <div className="mt-4 overflow-x-auto rounded-card border border-line bg-surface shadow-card">
                <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-surface-2">
                    <tr className="border-b border-line">
                      {(["title", "status", "assignee", "priority", "dueDate"] as const).map((sort) => (
                        <th
                          key={sort}
                          scope="col"
                          aria-sort={
                            query.sort === sort
                              ? query.order === "asc"
                                ? "ascending"
                                : "descending"
                              : "none"
                          }
                          className="px-4 py-3 text-cap uppercase tracking-wide"
                        >
                          {sortHeader(sort)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTasks.map((task) => (
                      <TaskRow
                        key={task.id}
                        task={task}
                        columns={data.columns}
                        members={data.project.members}
                        onOpen={() =>
                          navigate(
                            `/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(task.reference)}`,
                          )
                        }
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </BoardLayout>
  );
}

export function TaskDetailsPlaceholder() {
  const { projectId = "", reference = "" } = useParams();
  return (
    <main className="grid min-h-dvh place-items-center bg-canvas p-6">
      <EmptyState
        title="Task details are coming soon"
        description={`${reference} belongs to the project task detail view.`}
        action={
          <Link
            to={`/projects/${encodeURIComponent(projectId)}/tasks`}
            className="inline-flex h-9 items-center rounded-control bg-primary px-3.5 text-body font-medium text-primary-ink hover:bg-primary-hover"
          >
            Back to tasks
          </Link>
        }
      />
    </main>
  );
}
