import { recordActivity } from "../activity";
import { HttpResponse } from "msw";
import { z } from "zod";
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
function validateAssignee(assigneeId: string | null) {
  if (
    assigneeId !== null &&
    !db.members.some((member) => member.id === assigneeId)
  )
    refuse(400, "VALIDATION", "Unknown assignee.");
}
export const taskHandlers = [
  endpoint(
    "get",
    "/api/v1/projects/{projectId}/tasks",
    ({ params, request }) => {
      requireProject(String(params.projectId));
      const query = new URL(request.url).searchParams;
      const tasks = db.tasks.filter(
        (task) =>
          !task.archived &&
          task.projectId === params.projectId &&
          (!query.has("columnId") || task.columnId === query.get("columnId")) &&
          (!query.has("assigneeId") ||
            task.assigneeId === query.get("assigneeId")),
      );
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
        priority: "medium" as const,
        labels: [],
        assigneeIds: input.assigneeId ? [input.assigneeId] : [],
        checklist: [],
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
            .enum(["lowest", "low", "medium", "high", "highest"])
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
