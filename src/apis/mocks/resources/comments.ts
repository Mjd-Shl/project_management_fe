import { HttpResponse } from "msw";
import { commentSchema } from "../../../services/task-discussion/taskMentions";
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
function writable(taskId: string) {
  const task = requireTask(taskId);
  if (task.archived || requireProject(task.projectId).archived)
    refuse(403, "FORBIDDEN", "Archived tasks and projects are read-only.");
  return task;
}
function validateMentions(text: string, projectId: string) {
  for (const match of text.matchAll(/@\[([^\]\n]+)\]\(([^()\s]+)\)/g)) {
    if (
      !requireProject(projectId).members.some(
        (member) => member.id === match[2],
      )
    )
      refuse(400, "VALIDATION", "Mention a member of this project.");
  }
}
function own(id: string) {
  const comment =
    db.comments.find((item) => item.id === id) ??
    refuse(404, "NOT_FOUND", "Comment not found.");
  writable(comment.taskId);
  if (comment.authorId !== db.session.userId)
    refuse(403, "FORBIDDEN", "You can only change your own comments.");
  return comment;
}
export const commentHandlers = [
  endpoint("get", "/api/v1/tasks/{taskId}/comments", ({ params, request }) => {
    const task = requireTask(String(params.taskId));
    return HttpResponse.json(
      paginate(
        request,
        db.comments.filter((item) => item.taskId === task.id),
      ),
    );
  }),
  endpoint(
    "post",
    "/api/v1/tasks/{taskId}/comments",
    async ({ params, request }) => {
      const task = writable(String(params.taskId));
      const input = await body(request, commentSchema);
      validateMentions(input.body, task.projectId);
      const created = {
        ...input,
        id: crypto.randomUUID(),
        taskId: task.id,
        authorId: db.session.userId,
        createdAt: new Date().toISOString(),
      };
      db.comments.push(created);
      recordActivity(task.id, "Added a comment.");
      return ok(created);
    },
    true,
    true,
  ),
  endpoint(
    "patch",
    "/api/v1/comments/{commentId}",
    async ({ params, request }) => {
      const comment = own(String(params.commentId));
      const input = await body(request, commentSchema);
      validateMentions(input.body, requireTask(comment.taskId).projectId);
      Object.assign(comment, input, { editedAt: new Date().toISOString() });
      recordActivity(comment.taskId, "Edited a comment.");
      return ok(comment);
    },
    true,
    true,
  ),
  endpoint(
    "delete",
    "/api/v1/comments/{commentId}",
    ({ params }) => {
      const comment = own(String(params.commentId));
      db.comments.splice(db.comments.indexOf(comment), 1);
      recordActivity(comment.taskId, "Deleted a comment.");
      return noContent();
    },
    true,
    true,
  ),
  endpoint("get", "/api/v1/tasks/{taskId}/activity", ({ params, request }) => {
    const task = requireTask(String(params.taskId));
    return HttpResponse.json(
      paginate(
        request,
        db.activity.filter((item) => item.taskId === task.id),
      ),
    );
  }),
];
