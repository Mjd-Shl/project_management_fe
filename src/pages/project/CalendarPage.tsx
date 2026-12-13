import { useEffect, useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Skeleton } from "../../components/ui/Skeleton";
import BoardLayout from "../../layout/BoardLayout";
import { boardToday, validBoardDate } from "../../services/boardApi";
import { readTaskTableQuery, taskDetailsPath } from "../../services/taskTable";
import { useBoard } from "../../services/useBoard";
import type { BoardTask } from "../../types/board";

const taskQueryParams = [
  "assignee",
  "label",
  "priority",
  "due",
  "q",
  "sort",
  "order",
] as const;
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function currentMonth() {
  return boardToday().slice(0, 7);
}

function validMonth(value: string | null): value is string {
  return value !== null && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

function shiftMonth(value: string, amount: number) {
  const [year, month] = value.split("-").map(Number);
  const date = new Date(year, month - 1 + amount, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthDays(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const leading = new Date(year, monthNumber - 1, 1).getDay();
  const count = new Date(year, monthNumber, 0).getDate();
  const days: (number | null)[] = [
    ...Array<number | null>(leading).fill(null),
    ...Array.from({ length: count }, (_, index) => index + 1),
  ];
  while (days.length % 7) days.push(null);
  return days;
}

function dateKey(month: string, day: number) {
  return `${month}-${String(day).padStart(2, "0")}`;
}

function formatMonth(month: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(new Date(`${month}-01T12:00:00`));
}

function formatDay(date: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-US", options).format(
    new Date(`${date}T12:00:00`),
  );
}

function CalendarTask({
  task,
  onOpen,
}: {
  task: BoardTask;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={`Open task ${task.reference}: ${task.title}`}
      onClick={onOpen}
      className="flex w-full min-w-0 flex-col items-start gap-1 rounded-control border border-line bg-surface px-2 py-1.5 text-left shadow-card transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-gold"
    >
      <span className="w-full truncate text-sm font-medium text-ink">
        {task.title}
      </span>
      <Badge variant={task.priority}>
        {task.priority[0]}{task.priority.slice(1).toLowerCase()}
      </Badge>
    </button>
  );
}

export default function CalendarPage() {
  const location = useLocation();
  const { projectId = "" } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const taskParams = new URLSearchParams();
  taskQueryParams.forEach((name) => {
    const value = searchParams.get(name);
    if (value !== null) taskParams.set(name, value);
  });
  const taskQueryKey = taskParams.toString();
  const query = useMemo(
    () => readTaskTableQuery(new URLSearchParams(taskQueryKey)),
    [taskQueryKey],
  );
  const board = useBoard(projectId, query);
  const { data } = board;
  const monthParam = searchParams.get("month");
  const month = validMonth(monthParam) ? monthParam : currentMonth();
  const days = useMemo(() => monthDays(month), [month]);
  const tasksByDate = useMemo(() => {
    const grouped = new Map<string, BoardTask[]>();
    for (const task of data?.tasks ?? []) {
      if (!validBoardDate(task.dueDate) || !task.dueDate.startsWith(`${month}-`))
        continue;
      const tasks = grouped.get(task.dueDate) ?? [];
      tasks.push(task);
      grouped.set(task.dueDate, tasks);
    }
    return grouped;
  }, [data?.tasks, month]);
  const undatedTasks = useMemo(
    () => (data?.tasks ?? []).filter((task) => !validBoardDate(task.dueDate)),
    [data?.tasks],
  );
  const mobileGroups = [...tasksByDate.entries()].sort(([a], [b]) =>
    a.localeCompare(b),
  );

  useEffect(() => {
    document.title = `${data?.project.name ?? "Project"} · Calendar · Taskline`;
  }, [data?.project.name]);

  function showMonth(nextMonth: string) {
    const next = new URLSearchParams(searchParams);
    next.set("month", nextMonth);
    setSearchParams(next);
  }

  function openTask(task: BoardTask) {
    navigate(taskDetailsPath(projectId, task.reference), { state: { taskReturnTo: location.pathname + location.search + location.hash } });
  }

  const content = board.loading ? (
    <div
      role="status"
      aria-label="Loading calendar tasks"
      className="flex flex-col gap-3 p-5 sm:p-8"
    >
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  ) : !data ? (
    <EmptyState
      title="Could not load calendar"
      description={board.error}
      action={<Button onClick={board.reload}>Retry</Button>}
    />
  ) : (
    <div className="min-h-0 flex-1 overflow-auto overscroll-contain p-4 sm:p-8">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-h2 font-semibold text-ink">
          {formatMonth(month)}
        </h2>
        <Button
          variant="secondary"
          size="sm"
          aria-label="Previous month"
          onClick={() => showMonth(shiftMonth(month, -1))}
        >
          <ChevronLeft size={16} aria-hidden="true" />
          Previous
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => showMonth(currentMonth())}
        >
          This month
        </Button>
        <Button
          variant="secondary"
          size="sm"
          aria-label="Next month"
          onClick={() => showMonth(shiftMonth(month, 1))}
        >
          Next
          <ChevronRight size={16} aria-hidden="true" />
        </Button>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_260px]">
        <section
          aria-label={`${formatMonth(month)} calendar`}
          className="hidden min-w-0 overflow-hidden rounded-card border border-line bg-surface shadow-card xl:block"
        >
          <div className="grid grid-cols-7 bg-surface-2">
            {weekdays.map((day) => (
              <div
                key={day}
                className="border-b border-line px-2 py-2.5 text-center text-cap font-semibold text-ink-2"
              >
                {day}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {days.map((day, index) => {
              const date = day ? dateKey(month, day) : "";
              const dateTasks = tasksByDate.get(date) ?? [];
              const isToday = date === boardToday();
              return (
                <div
                  key={date || `blank-${index}`}
                  aria-label={date ? formatDay(date, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  }) : undefined}
                  className={`min-h-28 border-b border-line p-2 ${index % 7 !== 6 ? "border-r" : ""} ${day ? "bg-surface" : "bg-surface-2"}`}
                >
                  {day && (
                    <>
                      <span
                        className={`mb-2 grid size-7 place-items-center rounded-full text-sm ${isToday ? "bg-primary text-primary-ink" : "text-ink-2"}`}
                      >
                        {day}
                      </span>
                      <div className="flex flex-col gap-1.5">
                        {dateTasks.map((task) => (
                          <CalendarTask
                            key={task.id}
                            task={task}
                            onOpen={() => openTask(task)}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
          {tasksByDate.size === 0 && (
            <p className="border-t border-line px-4 py-3 text-sm text-ink-3">
              No tasks due this month.
            </p>
          )}
        </section>

        <section aria-label="Tasks grouped by day" className="space-y-4 xl:hidden">
          {mobileGroups.length ? (
            mobileGroups.map(([date, tasks]) => (
              <section key={date} className="space-y-2">
                <h3 className="text-sm font-semibold text-ink">
                  {formatDay(date, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  })}
                </h3>
                <div className="flex flex-col gap-2">
                  {tasks.map((task) => (
                    <CalendarTask
                      key={task.id}
                      task={task}
                      onOpen={() => openTask(task)}
                    />
                  ))}
                </div>
              </section>
            ))
          ) : (
            <EmptyState
              title="No tasks due this month"
              description="Tasks with due dates in this month will appear here."
            />
          )}
        </section>

        <aside
          aria-label="Tasks without due dates"
          className="hidden rounded-card border border-line bg-surface p-4 shadow-card xl:block"
        >
          <h2 className="mb-3 text-h2 font-semibold text-ink">
            No due date
            <span className="ml-2 text-sm font-normal text-ink-3">
              {undatedTasks.length}
            </span>
          </h2>
          {undatedTasks.length ? (
            <div className="flex flex-col gap-2">
              {undatedTasks.map((task) => (
                <CalendarTask
                  key={task.id}
                  task={task}
                  onOpen={() => openTask(task)}
                />
              ))}
            </div>
          ) : (
            <p className="text-sm text-ink-3">No tasks without due dates.</p>
          )}
        </aside>

        <section
          aria-label="Tasks without due dates"
          className="space-y-2 xl:hidden"
        >
          <h2 className="text-sm font-semibold text-ink">No due date</h2>
          {undatedTasks.length ? (
            <div className="flex flex-col gap-2">
              {undatedTasks.map((task) => (
                <CalendarTask
                  key={task.id}
                  task={task}
                  onOpen={() => openTask(task)}
                />
              ))}
            </div>
          ) : (
            <p className="text-sm text-ink-3">No tasks without due dates.</p>
          )}
        </section>
      </div>
    </div>
  );

  return (
    <BoardLayout data={data} view="Calendar">
      {content}
    </BoardLayout>
  );
}
