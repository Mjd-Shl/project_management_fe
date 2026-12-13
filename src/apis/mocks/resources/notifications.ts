import { HttpResponse } from "msw";
import { db } from "../db";
import { endpoint, ok, paginate, refuse } from "../helpers";

function notificationView({
  id,
  kind,
  title,
  message,
  projectId,
  createdAt,
  readAt,
}: (typeof db.notifications)[number]) {
  return { id, kind, title, message, projectId, createdAt, readAt };
}
export const notificationHandlers = [
  endpoint("get", "/api/v1/notifications", ({ request }) =>
    HttpResponse.json(
      paginate(
        request,
        db.notifications
          .filter((item) => item.recipientId === db.session.userId)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map(notificationView),
      ),
    ),
  ),
  endpoint(
    "post",
    "/api/v1/notifications/{notificationId}/read",
    ({ params }) => {
      const item =
        db.notifications.find(
          (item) =>
            item.id === params.notificationId &&
            item.recipientId === db.session.userId,
        ) ?? refuse(404, "NOT_FOUND", "Notification not found.");
      item.readAt ??= new Date().toISOString();
      return ok(notificationView(item));
    },
    true,
    true,
  ),
];
