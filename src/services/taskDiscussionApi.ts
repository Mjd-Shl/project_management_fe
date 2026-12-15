import { api } from "../apis";
import type { components } from "../apis/schema";
import { validateAttachment } from "./taskAttachments";
export type TaskComment = components["schemas"]["Comment"];
export type TaskAttachment = components["schemas"]["TaskAttachment"];
export type TaskActivity = components["schemas"]["TaskActivity"];
export async function loadTaskActivity(taskId: string, signal?: AbortSignal) {
  const activity: TaskActivity[] = [];
  for (let page = 1; ; page++) {
    const result = await api.request(
      "/api/v1/tasks/{taskId}/activity",
      "get",
      { params: { taskId }, query: { page, perPage: 100 }, signal },
    );
    activity.push(...result.data);
    if (page >= result.meta.totalPages) return activity;
  }
}
export async function loadTaskDiscussion(taskId: string, signal?: AbortSignal) {
  const comments: TaskComment[] = [],
    attachments: TaskAttachment[] = [];
  const [, , activity] = await Promise.all([
    (async () => {
      for (let page = 1; ; page++) {
        const result = await api.request(
          "/api/v1/tasks/{taskId}/comments",
          "get",
          { params: { taskId }, query: { page, perPage: 100 }, signal },
        );
        comments.push(...result.data);
        if (page >= result.meta.totalPages) break;
      }
    })(),
    (async () => {
      for (let page = 1; ; page++) {
        const result = await api.request(
          "/api/v1/tasks/{taskId}/attachments",
          "get",
          { params: { taskId }, query: { page, perPage: 100 }, signal },
        );
        attachments.push(...result.data);
        if (page >= result.meta.totalPages) break;
      }
    })(),
    loadTaskActivity(taskId, signal),
  ]);
  return { comments, attachments, activity };
}
export const discussionUser = (signal?: AbortSignal) =>
  api.request("/api/v1/me", "get", { signal }).then((result) => result.data);
export const createComment = (taskId: string, body: string) =>
  api
    .request("/api/v1/tasks/{taskId}/comments", "post", {
      params: { taskId },
      body: { body },
    })
    .then((result) => result.data);
export const editComment = (commentId: string, body: string) =>
  api
    .request("/api/v1/comments/{commentId}", "patch", {
      params: { commentId },
      body: { body },
    })
    .then((result) => result.data);
export const deleteComment = (commentId: string) =>
  api.request("/api/v1/comments/{commentId}", "delete", {
    params: { commentId },
  });
export async function uploadTaskAttachment(
  taskId: string,
  file: File,
  onUploadProgress: (loaded: number, total: number) => void,
  signal?: AbortSignal,
) {
  await validateAttachment(file);
  const body = new FormData();
  body.append("file", file, file.name);
  return (
    await api.request("/api/v1/tasks/{taskId}/attachments", "post", {
      params: { taskId },
      body,
      onUploadProgress,
      signal,
    })
  ).data;
}
export const downloadTaskAttachment = (
  attachmentId: string,
  signal?: AbortSignal,
) =>
  api.request("/api/v1/attachments/{attachmentId}/file", "get", {
    params: { attachmentId },
    responseType: "blob",
    signal,
  });
