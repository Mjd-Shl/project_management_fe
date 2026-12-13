import { db } from "./db";
export function recordActivity(taskId: string, message: string) {
  db.activity.push({
    id: crypto.randomUUID(),
    taskId,
    actorId: db.session.userId,
    message,
    createdAt: new Date().toISOString(),
  });
}
