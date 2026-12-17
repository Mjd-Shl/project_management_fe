import { HttpResponse } from "msw";
import { z } from "zod";
import { recordActivity } from "../activity";
import { db } from "../db";
import {
  body,
  endpoint,
  noContent,
  ok,
  paginate,
  refuse,
  requireProject,
  requireTask,
} from "../helpers";
import { taskStatus } from "../../../services/tasks/taskTable";
const taskInput = z.object({
  title: z.string().trim().min(1),
  description: z.string(),
  columnId: z.string(),
  assigneeId: z.string().nullable(),
  dueDate: z.iso.date().nullable(),
});
function validateColumn(columnId: string, projectId: string) {
  if (
    !db.columns.some(
      (column) => column.id === columnId && column.projectId === projectId,
    )
  )
    refuse(400, "VALIDATION", "The column must belong to the task project.");
}
function isDoneColumn(columnId: string) {
  return (
    taskStatus(db.columns.find((column) => column.id === columnId)).variant ===
    "done"
  );
}
function validateAssignee(assigneeId: string | null) {
  if (
    assigneeId !== null &&
    !db.members.some((member) => member.id === assigneeId)
  )
    refuse(400, "VALIDATION", "Unknown assignee.");
}
const taskPriorities = ["LOWEST", "LOW", "MEDIUM", "HIGH", "HIGHEST"];
const priorityRank = new Map(
  taskPriorities.map((priority, index) => [priority, index]),
);
const taskSortFields = [
  "title",
  "status",
  "assignee",
  "priority",
  "dueDate",
] as const;
function isValidDate(value: unknown): value is string {
  return typeof value === "string" && z.iso.date().safeParse(value).success;
}
function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
function isWithinThisWeek(date: string, todayDate: string) {
  const current = new Date(`${todayDate}T12:00:00`);
  const day = current.getDay();
  current.setDate(current.getDate() + (day === 0 ? -6 : 1 - day));
  const monday = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}-${String(current.getDate()).padStart(2, "0")}`;
  current.setDate(current.getDate() + 6);
  const sunday = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}-${String(current.getDate()).padStart(2, "0")}`;
  return date >= monday && date <= sunday;
}
function filterAndSortTasks(
  projectId: string,
  request: Request,
) {
  const query = new URL(request.url).searchParams;
  const search = query.get("q")?.trim().toLocaleLowerCase() ?? "";
  const todayDate = today();
  const visible = db.tasks.filter((task) => {
    if (
      task.archived ||
      task.projectId !== projectId ||
      (query.has("columnId") && task.columnId !== query.get("columnId")) ||
      (query.has("assigneeId") && task.assigneeId !== query.get("assigneeId"))
    )
      return false;
    const assigneeIds = task.assigneeIds?.length
      ? task.assigneeIds
      : task.assigneeId
        ? [task.assigneeId]
        : [];
    if (query.get("assignee") && !assigneeIds.includes(query.get("assignee")!))
      return false;
    if (query.get("label") && !task.labels?.includes(query.get("label")!))
      return false;
    if (query.get("priority") && task.priority !== query.get("priority"))
      return false;

    const dueDate = task.dueDate;
    const column = db.columns.find((item) => item.id === task.columnId);
    const done =
      column?.isDone ||
      ["done", "complete"].includes(column?.name.toLowerCase() ?? "");
    switch (query.get("due")) {
      case "no-date":
        if (isValidDate(dueDate)) return false;
        break;
      case "overdue":
        if (!isValidDate(dueDate) || dueDate >= todayDate || done) return false;
        break;
      case "this-week":
        if (!isValidDate(dueDate) || !isWithinThisWeek(dueDate, todayDate))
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
  const sort = taskSortFields.includes(sortValue as (typeof taskSortFields)[number])
    ? sortValue
    : "title";
  const direction = query.get("order") === "desc" ? -1 : 1;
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
          const names = (task: (typeof visible)[number]) =>
            (task.assigneeIds?.length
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
            (priorityRank.get(a.priority ?? "") ?? 0) -
            (priorityRank.get(b.priority ?? "") ?? 0);
          break;
        case "dueDate":
          if (!isValidDate(a.dueDate) || !isValidDate(b.dueDate)) {
            if (!isValidDate(a.dueDate) && !isValidDate(b.dueDate))
              comparison = 0;
            else return !isValidDate(a.dueDate) ? 1 : -1;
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
      const project = requireProject(String(params.projectId));
      const input = await body(request, taskInput);
      validateColumn(input.columnId, project.id);
      validateAssignee(input.assigneeId);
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
    const existing = requireTask(String(params.taskId));
    if (existing.archived) refuse(404, "NOT_FOUND", "Task is archived.");
    if (requireProject(existing.projectId).archived)
      refuse(403, "FORBIDDEN", "Archived projects are read-only.");
    const input = await body(
      request,
      z
        .object({
          title: z.string().trim().min(1).max(250).optional(),
          description: z.string().max(20000).optional(),
          columnId: z.string().optional(),
          assigneeId: z.string().nullable().optional(),
          dueDate: z.iso.date().nullable().optional(),
          priority: z
            .enum(["LOWEST", "LOW", "MEDIUM", "HIGH", "HIGHEST"])
            .optional(),
          labels: z.array(z.string()).max(100).optional(),
          assigneeIds: z.array(z.string()).max(100).optional(),
          checklist: z
            .array(
              z.object({
                id: z.string().min(1),
                text: z.string().trim().min(1).max(250),
                done: z.boolean(),
              }),
            )
            .max(100)
            .optional(),
        })
        .strict()
        .refine(
          (value) => Object.keys(value).length > 0,
          "Submit a field to update.",
        ),
    );
    if (input.columnId !== undefined)
      validateColumn(input.columnId, existing.projectId);
    if (input.assigneeId !== undefined) validateAssignee(input.assigneeId);
    if (input.assigneeIds) {
      if (
        new Set(input.assigneeIds).size !== input.assigneeIds.length ||
        input.assigneeIds.some(
          (id) =>
            !requireProject(existing.projectId).members.some(
              (member) => member.id === id,
            ),
        )
      )
        refuse(400, "VALIDATION", "Choose assignees from this project.");
    }
    if (
      input.labels &&
      (new Set(input.labels).size !== input.labels.length ||
        input.labels.some(
          (name) => !db.labels.some((label) => label.name === name),
        ))
    )
      refuse(400, "VALIDATION", "Choose labels from this workspace.");
    if (
      input.checklist &&
      new Set(input.checklist.map((item) => item.id)).size !==
        input.checklist.length
    )
      refuse(400, "VALIDATION", "Checklist item IDs must be unique.");
    const wasDone = isDoneColumn(existing.columnId);
    const willBeDone = isDoneColumn(input.columnId ?? existing.columnId);
    Object.assign(existing, input);
    if (!wasDone && willBeDone) existing.completedAt = new Date().toISOString();
    else if (wasDone && !willBeDone) existing.completedAt = null;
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
    if (requireProject(existing.projectId).archived)
      refuse(403, "FORBIDDEN", "Archived projects are read-only.");
    existing.archived = true;
    recordActivity(existing.id, "Archived the task.");
    return ok(existing);
  }),
  endpoint("delete", "/api/v1/tasks/{taskId}", ({ params }) => {
    const existing = requireTask(String(params.taskId));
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
      const existing = requireTask(String(params.taskId));
      if (existing.archived) refuse(404, "NOT_FOUND", "Task is archived.");
      const input = await body(
        request,
        z.object({
          columnId: z.string(),
          beforeId: z.string().nullable().optional(),
          afterId: z.string().nullable().optional(),
        }),
      );
      validateColumn(input.columnId, existing.projectId);
      if (requireProject(existing.projectId).archived)
        refuse(403, "FORBIDDEN", "Archived projects are read-only.");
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
      const wasDone = isDoneColumn(existing.columnId);
      const willBeDone = isDoneColumn(input.columnId);
      db.tasks.splice(db.tasks.indexOf(existing), 1);
      existing.columnId = input.columnId;
      if (!wasDone && willBeDone) existing.completedAt = new Date().toISOString();
      else if (wasDone && !willBeDone) existing.completedAt = null;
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
