import { Check } from "../assets/icons/index";
import { useEffect, useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { boardToday, validBoardDate } from "../apis/board/boardApi";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { IconButton } from "../components/ui/IconButton";
import { Skeleton } from "../components/ui/Skeleton";
import BoardLayout from "../layout/BoardLayout";
import { groupMyTasks } from "../services/tasks/myTasks";
import type { TaskGroupProps, TaskRowProps } from "../types/pages/tasks/MyTasksPage";

import { useMyTasks } from "../hooks/tasks/useMyTasks";
import { taskDetailsPath } from "../services/tasks/taskTable";

function formatDueDate(date: string | null) {
  if (!validBoardDate(date)) return "No due date";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00`));
}

function TaskRow({
  item,
  pending,
  onComplete,
}: TaskRowProps) {
  const { task, project } = item;
  const hasDueDate = validBoardDate(task.dueDate);

  return (
    <li
      className="flex flex-col gap-3 border-b border-line p-4 last:border-0 sm:flex-row sm:items-center"
      aria-busy={pending}
    >
      {item.canComplete && (
        <IconButton
          icon={<Check size={16} />}
          label={`Mark ${task.reference} complete`}
          disabled={pending}
          onClick={onComplete}
          className="self-start sm:self-auto"
        />
      )}
      <Link
        to={taskDetailsPath(project.id, task.reference)}
        aria-label={`Open task ${task.reference}: ${task.title}`}
        className="flex min-w-0 flex-1 flex-col gap-1 rounded-control focus-visible:outline-2 focus-visible:outline-gold"
      >
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <span className="truncate font-medium text-ink">{task.title}</span>
          <span className="text-cap text-ink-3">{task.reference}</span>
        </span>
        <span className="text-sm font-medium text-ink-2">{project.name}</span>
      </Link>
      <Badge variant={task.priority}>
        {task.priority[0]}
        {task.priority.slice(1).toLowerCase()}
      </Badge>
      {hasDueDate ? (
        <time
          dateTime={task.dueDate ?? undefined}
          className="whitespace-nowrap text-sm text-ink-2"
        >
          {formatDueDate(task.dueDate)}
        </time>
      ) : (
        <span className="whitespace-nowrap text-sm text-ink-3">
          No due date
        </span>
      )}
    </li>
  );
}

function TaskGroup({
  title,
  items,
  pendingTaskIds,
  onComplete,
}: TaskGroupProps) {
  if (items.length === 0) return null;
  return (
    <section aria-label={`${title} tasks`} className="space-y-3">
      <h2 className="text-lg font-semibold text-ink">
        {title} <span className="text-sm font-medium text-ink-3">({items.length})</span>
      </h2>
      <ul className="overflow-hidden ui-panel-raised">
        {items.map((item) => (
          <TaskRow
            key={item.task.id}
            item={item}
            pending={pendingTaskIds.has(item.task.id)}
            onComplete={() => onComplete(item.task.id)}
          />
        ))}
      </ul>
    </section>
  );
}

export default function MyTasksPage() {
  const { workspaceId = "" } = useParams();
  const myTasks = useMyTasks(workspaceId);
  const { data } = myTasks;
  const today = boardToday();
  const groups = useMemo(
    () => groupMyTasks(data?.tasks ?? [], today),
    [data?.tasks, today],
  );

  useEffect(() => {
    document.title = "My Tasks · Taskline";
  }, []);

  function complete(taskId: string) {
    void myTasks.completeTask(taskId).catch((error: unknown) => {
      toast.error(
        error instanceof Error ? error.message : "Could not complete task.",
      );
    });
  }

  return (
    <BoardLayout
      data={
        data
          ? { workspace: data.workspace, projects: data.projects }
          : null
      }
      view="My Tasks"
    >
      <>
        <header className="shrink-0 border-b border-line bg-surface px-4 py-5 sm:px-8">
          <h1 className="ui-page-title">
            My Tasks
          </h1>
        </header>
        {myTasks.loading && !data ? (
          <div
            role="status"
            aria-label="Loading my tasks"
            className="flex flex-col gap-4 overflow-auto p-4 sm:p-8"
          >
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : !data ? (
          <EmptyState
            title="Could not load your tasks"
            description={myTasks.error}
            action={
              <Button onClick={() => void myTasks.load(true)}>Retry</Button>
            }
          />
        ) : data.tasks.length === 0 ? (
          <div className="ui-empty-container p-4">
            <EmptyState
              title="You're all caught up"
              description="Open tasks assigned to you will appear here."
            />
          </div>
        ) : (
          <div className="min-h-0 flex-1 space-y-7 overflow-auto p-4 sm:p-8">
            {myTasks.error && (
              <p role="status" className="text-sm text-warning">
                Could not refresh tasks: {myTasks.error}
              </p>
            )}
            <TaskGroup
              title="Overdue"
              items={groups.overdue}
              pendingTaskIds={myTasks.pendingTaskIds}
              onComplete={complete}
            />
            <TaskGroup
              title="Today"
              items={groups.today}
              pendingTaskIds={myTasks.pendingTaskIds}
              onComplete={complete}
            />
            <TaskGroup
              title="Upcoming"
              items={groups.upcoming}
              pendingTaskIds={myTasks.pendingTaskIds}
              onComplete={complete}
            />
          </div>
        )}
      </>
    </BoardLayout>
  );
}
