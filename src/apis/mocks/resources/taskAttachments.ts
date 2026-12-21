import { HttpResponse } from "msw";
import {
  blobBytes,
  validateAttachment,
} from "../../../services/task-discussion/taskAttachments";
import { recordActivity } from "../activity";
import { db } from "../db";
import {
  endpoint,
  ok,
  paginate,
  refuse,
  requireProject,
  requireTask,
} from "../helpers";
export const taskAttachmentHandlers = [
  endpoint(
    "get",
    "/api/v1/tasks/{taskId}/attachments",
    ({ params, request }) => {
      const task = requireTask(String(params.taskId));
      return HttpResponse.json(
        paginate(
          request,
          db.attachments.filter((item) => item.taskId === task.id),
        ),
      );
    },
  ),
  endpoint(
    "post",
    "/api/v1/tasks/{taskId}/attachments",
    async ({ params, request }) => {
      const task = requireTask(String(params.taskId));
      if (task.archived || requireProject(task.projectId).archived)
        refuse(403, "FORBIDDEN", "Archived tasks and projects are read-only.");
      const form = await request
        .formData()
        .catch(() => refuse(400, "VALIDATION", "Choose a file."));
      const file = form.get("file");
      if (!file || typeof file === "string")
        refuse(400, "VALIDATION", "Choose a file.");
      let mimeType: string;
      try {
        mimeType = (await validateAttachment(file)).mimeType;
      } catch (error) {
        refuse(
          400,
          "VALIDATION",
          error instanceof Error ? error.message : "Invalid file.",
        );
      }
      const created = {
        id: crypto.randomUUID(),
        taskId: task.id,
        name: file.name,
        mimeType,
        size: file.size,
        createdById: db.session.userId,
        createdAt: new Date().toISOString(),
      };
      db.attachmentFiles.set(created.id, {
        bytes: Array.from(new Uint8Array(await blobBytes(file))),
        mimeType,
      });
      db.attachments.push(created);
      recordActivity(task.id, "Attached " + file.name + ".");
      return ok(created);
    },
  ),
  endpoint("get", "/api/v1/attachments/{attachmentId}/file", ({ params }) => {
    const item =
      db.attachments.find((file) => file.id === params.attachmentId) ??
      refuse(404, "NOT_FOUND", "Attachment not found.");
    requireTask(item.taskId);
    const file =
      db.attachmentFiles.get(item.id) ??
      refuse(404, "NOT_FOUND", "Attachment not found.");
    return new HttpResponse(Uint8Array.from(file.bytes).buffer, {
      headers: {
        "Content-Type": item.mimeType,
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(item.name)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }),
];
