import { z } from "zod";
import { db } from "../db";
import { body, endpoint, noContent, ok, refuse } from "../helpers";
const credentials = z.object({ email: z.email(), password: z.string().min(1) });
const session = () => ({
  accessToken: "atlas-access-token",
  user:
    db.members.find((member) => member.id === db.session.userId) ??
    db.members[0],
});
export const authHandlers = [
  endpoint(
    "post",
    "/api/v1/auth/login",
    async ({ request }) => {
      await body(request, credentials);
      db.session.active = true;
      return ok(session());
    },
    false,
  ),
  endpoint(
    "post",
    "/api/v1/auth/refresh",
    () => {
      if (!db.session.active)
        refuse(401, "UNAUTHORIZED", "Please sign in again.");
      return ok(session());
    },
    false,
  ),
  endpoint(
    "post",
    "/api/v1/auth/logout",
    () => {
      db.session.active = false;
      return noContent();
    },
    false,
  ),
  endpoint("get", "/api/v1/me", () =>
    ok(
      db.members.find((member) => member.id === db.session.userId) ??
        db.members[0],
    ),
  ),
];
