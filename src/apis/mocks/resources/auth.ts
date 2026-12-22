import { loginSchema } from "../../../schemas/auth/authSchema";
import type { Session } from "../../../types/auth";
import { MOCK_ACCESS_TOKEN } from "../permissions";
import { db } from "../db";
import { body, endpoint, noContent, ok, refuse } from "../helpers";
const currentUser = () =>
  db.members.find((member) => member.id === db.session.userId) ?? db.members[0];
const session = (): Session => ({ accessToken: MOCK_ACCESS_TOKEN, user: currentUser() });
export const authHandlers = [
  endpoint(
    "post",
    "/api/v1/auth/login",
    async ({ request }) => {
      await body(request, loginSchema);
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
  endpoint("get", "/api/v1/me", () => ok(currentUser())),
];
