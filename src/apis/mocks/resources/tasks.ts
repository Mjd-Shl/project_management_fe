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
    const input = await body(request, taskInput);
    validateColumn(input.columnId, existing.projectId);
    validateAssignee(input.assigneeId);
    Object.assign(existing, input);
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
