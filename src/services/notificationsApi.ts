import { api } from "../apis";
import type { components } from "../apis/schema";
export type AppNotification = components["schemas"]["AppNotification"];

export async function loadNotifications(signal?: AbortSignal) {
  const rows: AppNotification[] = [];
  for (let page = 1; ; page++) {
    const result = await api.request("/api/v1/notifications", "get", {
      query: { page, perPage: 100 },
      signal,
    });
    rows.push(...result.data);
    if (page >= result.meta.totalPages) return rows;
  }
}
export const markNotificationRead = (notificationId: string) =>
  api
    .request("/api/v1/notifications/{notificationId}/read", "post", {
      params: { notificationId },
    })
    .then((result) => result.data);
