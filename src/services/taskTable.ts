import type { BoardColumn, BoardTask } from "../types/board";
import type { TaskPriority, TaskStatus } from "../components/ui/Badge";
import { validBoardDate } from "./boardApi";

export type TaskSort = "title" | "status" | "assignee" | "priority" | "dueDate";
export type TaskOrder = "asc" | "desc";
export type TaskTableQuery = {
  assignee: string;
  label: string;
  priority: string;
  due: "" | "overdue" | "this-week" | "no-date";
  q: string;
  sort: TaskSort;
  order: TaskOrder;
};

const sortFields: TaskSort[] = [
  "title",
  "status",
  "assignee",
  "priority",
  "dueDate",
];
const priorities: TaskPriority[] = [
  "lowest",
  "low",
  "medium",
  "high",
  "highest",
  "urgent",
];
const priorityRank = new Map(priorities.map((priority, index) => [priority, index]));

export function readTaskTableQuery(params: URLSearchParams): TaskTableQuery {
  const sort = params.get("sort");
  const order = params.get("order");
  const due = params.get("due");
  const priority = params.get("priority");
  return {
    assignee: params.get("assignee") ?? "",
    label: params.get("label") ?? "",
    priority:
      priority && priorities.includes(priority as TaskPriority) ? priority : "",
    due:
      due === "overdue" || due === "this-week" || due === "no-date" ? due : "",
    q: params.get("q") ?? "",
    sort: sort && sortFields.includes(sort as TaskSort) ? (sort as TaskSort) : "title",
    order: order === "desc" ? "desc" : "asc",
  };
}

export function taskStatus(column: BoardColumn | undefined): {
  label: string;
  variant: TaskStatus;
} {
  if (!column) return { label: "Unknown", variant: "todo" };
  const status = column.name.toLowerCase();
  if (column.isDone || status === "done" || status === "complete")
    return { label: column.name, variant: "done" };
  if (status.includes("review")) return { label: column.name, variant: "in-review" };
  if (
    status.includes("progress") ||
    status.includes("doing") ||
    status.includes("active")
  )
    return { label: column.name, variant: "in-progress" };
  return { label: column.name, variant: "todo" };
}

function isWithinThisWeek(date: string, today: string) {
  const current = new Date(`${today}T12:00:00`);
  const day = current.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  current.setDate(current.getDate() + mondayOffset);
  const monday = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}-${String(current.getDate()).padStart(2, "0")}`;
  current.setDate(current.getDate() + 6);
  const sunday = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}-${String(current.getDate()).padStart(2, "0")}`;
  return date >= monday && date <= sunday;
}

export function filterAndSortTasks(
  tasks: BoardTask[],
  columns: BoardColumn[],
  members: { id: string; name: string }[],
  query: TaskTableQuery,
  today: string,
) {
  const columnsById = new Map(columns.map((column) => [column.id, column]));
  const membersById = new Map(members.map((member) => [member.id, member]));
  const search = query.q.trim().toLocaleLowerCase();
  const visible = tasks.filter((task) => {
    const column = columnsById.get(task.columnId);
    const assigneeIds = task.assigneeIds.length
      ? task.assigneeIds
      : task.assigneeId
        ? [task.assigneeId]
        : [];
    if (query.assignee && !assigneeIds.includes(query.assignee)) return false;
    if (query.label && !task.labels.includes(query.label)) return false;
    if (query.priority && task.priority !== query.priority) return false;
    if (query.due === "no-date" && validBoardDate(task.dueDate)) return false;
    if (
      query.due === "overdue" &&
      (!validBoardDate(task.dueDate) || task.dueDate >= today || column?.isDone)
    )
      return false;
    if (
      query.due === "this-week" &&
      (!validBoardDate(task.dueDate) || !isWithinThisWeek(task.dueDate, today))
    )
      return false;
    if (search) {
      const searchable = [
        task.title,
        task.description,
        task.reference,
        ...task.labels,
      ]
        .join(" ")
        .toLocaleLowerCase();
      if (!searchable.includes(search)) return false;
    }
    return true;
  });

  const direction = query.order === "asc" ? 1 : -1;
  const compareText = (a: string, b: string) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
  return visible
    .map((task, index) => ({ task, index }))
    .sort(({ task: a, index: aIndex }, { task: b, index: bIndex }) => {
      let comparison: number;
      switch (query.sort) {
        case "status":
          comparison =
            (columnsById.get(a.columnId)?.position ?? -1) -
            (columnsById.get(b.columnId)?.position ?? -1);
          break;
        case "assignee": {
          const names = (task: BoardTask) =>
            (task.assigneeIds.length
              ? task.assigneeIds
              : task.assigneeId
                ? [task.assigneeId]
                : [])
              .map((id) => membersById.get(id)?.name ?? "")
              .sort()
              .join(", ");
          comparison = compareText(names(a), names(b));
          break;
        }
        case "priority":
          comparison =
            (priorityRank.get(a.priority) ?? 0) -
            (priorityRank.get(b.priority) ?? 0);
          break;
        case "dueDate":
          if (!validBoardDate(a.dueDate) || !validBoardDate(b.dueDate)) {
            if (!validBoardDate(a.dueDate) && !validBoardDate(b.dueDate))
              comparison = 0;
            else return !validBoardDate(a.dueDate) ? 1 : -1;
          } else {
            comparison = compareText(a.dueDate, b.dueDate);
          }
          break;
        default:
          comparison = compareText(a.title, b.title);
      }
      return comparison ? comparison * direction : aIndex - bIndex;
    })
    .map(({ task }) => task);
}
