import type { MockTask } from "../../../types/api/mocks";
import { hasProjectColumn } from "../../../schemas/board/columnSchema";
import { taskOrderSchema, taskSortSchema } from "../../../schemas/tasks/taskQuerySchema";
import { boardToday, localDate } from "../../../services/tasks/taskDates";
import { HttpResponse } from "msw";
import { TASK_PRIORITIES } from "../../../types/tasks";
import {
  taskInputSchema,
  taskMoveSchema,
  taskPatchSchema,
  validBoardDate,
} from "../../../schemas/tasks/taskSchema";
import { recordActivity } from "../activity";
import { db } from "../db";
import {
  body,
  endpoint,
  noContent,
  ok,
  paginate,
  refuse,
  hasProjectMember,
  requireProject,
  requireTask,
  requireWritableProject,
  requireWritableTask,
} from "../helpers";
import { taskStatus } from "../../../services/tasks/taskTable";
function validateColumn(columnId: string, projectId: string) {
  if (!hasProjectColumn(db.columns, projectId, columnId))
    refuse(400, "VALIDATION", "The column must belong to the task project.");
}
function isDoneColumn(columnId: string) {
  return (
    taskStatus(db.columns.find((column) => column.id === columnId)).variant ===
    "done"
  );
}
function validateAssignee(assigneeId: string | null, projectId: string) {
  if (assigneeId !== null && !hasProjectMember(requireProject(projectId), assigneeId))
    refuse(400, "VALIDATION", "Unknown assignee.");
}
function assignedIds(task: MockTask) {
  return task.assigneeIds?.length ? task.assigneeIds : task.assigneeId ? [task.assigneeId] : [];
}
function updateCompletion(task: MockTask, columnId: string) {
  const wasDone = isDoneColumn(task.columnId);
  const willBeDone = isDoneColumn(columnId);
  if (wasDone !== willBeDone) task.completedAt = willBeDone ? new Date().toISOString() : null;
}
const priorityRank = new Map(
  TASK_PRIORITIES.map((priority, index) => [priority, index]),
);
function isWithinThisWeek(date: string, todayDate: string) {
  const current = new Date(`${todayDate}T12:00:00`);
  const day = current.getDay();
  current.setDate(current.getDate() + (day === 0 ? -6 : 1 - day));
  const monday = localDate(current);
  current.setDate(current.getDate() + 6);
  const sunday = localDate(current);
  return date >= monday && date <= sunday;
}
function filterAndSortTasks(
  projectId: string,
  request: Request,
) {
  const query = new URL(request.url).searchParams;
  const search = query.get("q")?.trim().toLocaleLowerCase() ?? "";
  const todayDate = boardToday();
  const visible = db.tasks.filter((task) => {
    if (
      task.archived ||
      task.projectId !== projectId ||
      (query.has("columnId") && task.columnId !== query.get("columnId")) ||
      (query.has("assigneeId") && task.assigneeId !== query.get("assigneeId"))
    )
      return false;
    const assigneeIds = assignedIds(task);
    if (query.get("assignee") && !assigneeIds.includes(query.get("assignee")!))
      return false;
    if (query.get("label") && !task.labels?.includes(query.get("label")!))
      return false;
    if (query.get("priority") && task.priority !== query.get("priority"))
      return false;

    const dueDate = task.dueDate;
    const done = isDoneColumn(task.columnId);
    switch (query.get("due")) {
      case "no-date":
        if (validBoardDate(dueDate)) return false;
        break;
      case "overdue":
        if (!validBoardDate(dueDate) || dueDate >= todayDate || done) return false;
        break;
      case "this-week":
        if (!validBoardDate(dueDate) || !isWithinThisWeek(dueDate, todayDate))
          return false;
        break;
    }

    if (search) {
      const searchable = [
        task.title,
        task.description,
        task.reference ?? "",
        ...(task.labels ?? []),
      ]
        .join(" ")
        .toLocaleLowerCase();
      if (!searchable.includes(search)) return false;
    }
    return true;
  });

  const sortValue = query.get("sort");
  if (!sortValue) return visible;
  const sort = taskSortSchema.parse(sortValue);
  const direction = taskOrderSchema.parse(query.get("order")) === "desc" ? -1 : 1;
  const compareText = (a: string, b: string) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
  const membersById = new Map(db.members.map((member) => [member.id, member]));
  return visible
    .map((task, index) => ({ task, index }))
    .sort(({ task: a, index: aIndex }, { task: b, index: bIndex }) => {
      let comparison: number;
      switch (sort) {
        case "status":
          comparison =
            (db.columns.find((column) => column.id === a.columnId)?.position ??
              -1) -
            (db.columns.find((column) => column.id === b.columnId)?.position ??
              -1);
          break;
        case "assignee": {
          const names = (task: MockTask) =>
            assignedIds(task)
              .map((id) => membersById.get(id)?.name ?? "")
              .sort()
              .join(", ");
          comparison = compareText(names(a), names(b));
          break;
        }
        case "priority":
          comparison =
            (priorityRank.get(a.priority ?? TASK_PRIORITIES[0]) ?? 0) -
            (priorityRank.get(b.priority ?? TASK_PRIORITIES[0]) ?? 0);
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
export const taskHandlers = [
  endpoint(
    "get",
    "/api/v1/projects/{projectId}/tasks",
    ({ params, request }) => {
      const projectId = String(params.projectId);
      requireProject(projectId);
      const tasks = filterAndSortTasks(projectId, request);
      return HttpResponse.json(paginate(request, tasks));
    },
  ),
  endpoint(
    "post",
    "/api/v1/projects/{projectId}/tasks",
    async ({ params, request }) => {
      const project = requireWritableProject(String(params.projectId));
      const input = await body(request, taskInputSchema);
      validateColumn(input.columnId, project.id);
      validateAssignee(input.assigneeId, project.id);
      const next =
        Math.max(
          0,
          ...db.tasks
            .filter((task) => task.projectId === project.id)
            .map((task) => Number(task.reference?.split("-").at(-1)) || 0),
        ) + 1;
      const created = {
        ...input,
        id: crypto.randomUUID(),
        projectId: project.id,
        reference: `${project.key}-${next}`,
        priority: "MEDIUM" as const,
        labels: [],
        assigneeIds: input.assigneeId ? [input.assigneeId] : [],
        checklist: [],
        completedAt: isDoneColumn(input.columnId)
          ? new Date().toISOString()
          : null,
      };
      db.tasks.push(created);
      return ok(created);
    },
  ),
  endpoint("patch", "/api/v1/tasks/{taskId}", async ({ params, request }) => {
    const existing = requireWritableTask(String(params.taskId));
    const input = await body(request, taskPatchSchema);
    if (input.columnId !== undefined)
      validateColumn(input.columnId, existing.projectId);
    if (input.assigneeId !== undefined) validateAssignee(input.assigneeId, existing.projectId);
    if (input.assigneeIds) {
      const project = requireProject(existing.projectId);
      if (input.assigneeIds.some((id) => !hasProjectMember(project, id)))
        refuse(400, "VALIDATION", "Choose assignees from this project.");
    }
    if (input.labels?.some(name => !db.labels.some(label => label.name === name)))
      refuse(400, "VALIDATION", "Choose labels from this workspace.");
    if (input.columnId !== undefined) updateCompletion(existing, input.columnId);
    Object.assign(existing, input);
    recordActivity(
      existing.id,
      "Updated " + Object.keys(input).join(", ") + ".",
    );
    if (input.assigneeIds) existing.assigneeId = input.assigneeIds[0] ?? null;
    else if (input.assigneeId !== undefined)
      existing.assigneeIds = input.assigneeId ? [input.assigneeId] : [];
    return ok(existing);
  }),
  endpoint("post", "/api/v1/tasks/{taskId}/archive", ({ params }) => {
    const existing = requireTask(String(params.taskId));
    requireWritableProject(existing.projectId);
    existing.archived = true;
    recordActivity(existing.id, "Archived the task.");
    return ok(existing);
  }),
  endpoint("delete", "/api/v1/tasks/{taskId}", ({ params }) => {
    const existing = requireTask(String(params.taskId));
    requireWritableProject(existing.projectId);
    db.tasks.splice(db.tasks.indexOf(existing), 1);
    db.comments = db.comments.filter(
      (comment) => comment.taskId !== existing.id,
    );
    return noContent();
  }),
  endpoint(
    "post",
    "/api/v1/tasks/{taskId}/move",
    async ({ params, request }) => {
      const existing = requireWritableTask(String(params.taskId));
      const input = await body(request, taskMoveSchema);
      validateColumn(input.columnId, existing.projectId);
      const siblings = db.tasks.filter(
        (task) => task.columnId === input.columnId && task.id !== existing.id,
      );
      const next = input.beforeId
        ? siblings.find((task) => task.id === input.beforeId)
        : undefined;
      const previous = input.afterId
        ? siblings.find((task) => task.id === input.afterId)
        : undefined;
      if ((input.beforeId && !next) || (input.afterId && !previous))
        refuse(
          400,
          "VALIDATION",
          "Neighbors must belong to the destination column and cannot be the moving task.",
        );
      const position = next
        ? siblings.indexOf(next)
        : previous
          ? siblings.indexOf(previous) + 1
          : siblings.length;
      if (
        next &&
        previous &&
        siblings.indexOf(next) !== siblings.indexOf(previous) + 1
      )
        refuse(400, "VALIDATION", "The destination changed. Try again.");
      if (
        (next && input.afterId === null && position !== 0) ||
        (previous && input.beforeId === null && position !== siblings.length)
      )
        refuse(400, "VALIDATION", "The destination changed. Try again.");
      updateCompletion(existing, input.columnId);
      db.tasks.splice(db.tasks.indexOf(existing), 1);
      existing.columnId = input.columnId;
      recordActivity(
        existing.id,
        "Moved the task to " +
          db.columns.find((column) => column.id === input.columnId)!.name +
          ".",
      );
      const following = siblings[position];
      const preceding = siblings[position - 1];
      const insertion = following
        ? db.tasks.indexOf(following)
        : preceding
          ? db.tasks.indexOf(preceding) + 1
          : db.tasks.length;
      db.tasks.splice(insertion, 0, existing);
      return ok(existing);
    },
  ),
];
