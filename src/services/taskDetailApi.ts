import { api } from "../apis";
import type { components } from "../apis/schema";
import { boardTask } from "./boardApi";
export type TaskPatch = components["schemas"]["TaskPatchInput"];
export type WorkspaceLabel = components["schemas"]["WorkspaceLabel"];
export async function patchTask(taskId: string, patch: TaskPatch, key: string) {
  return boardTask(
    (
      await api.request("/api/v1/tasks/{taskId}", "patch", {
        params: { taskId },
        body: patch,
      })
    ).data,
    key,
  );
}
export const archiveTask = (taskId: string) =>
  api.request("/api/v1/tasks/{taskId}/archive", "post", { params: { taskId } });
export async function loadWorkspaceLabels(
  workspaceId: string,
  signal?: AbortSignal,
) {
  const labels: WorkspaceLabel[] = [];
  for (let page = 1; ; page++) {
    const result = await api.request(
      "/api/v1/workspaces/{workspaceId}/labels",
      "get",
      { params: { workspaceId }, query: { page, perPage: 100 }, signal },
    );
    labels.push(...result.data);
    if (page >= result.meta.totalPages) return labels;
  }
}
export const createWorkspaceLabel = async (workspaceId: string, name: string) =>
  (
    await api.request("/api/v1/workspaces/{workspaceId}/labels", "post", {
      params: { workspaceId },
      body: { name },
    })
  ).data;
