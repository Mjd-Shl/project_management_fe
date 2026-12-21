import { HttpResponse } from "msw";
import { z } from "zod";
import { labelNameSchema } from "../../../services/tasks/taskDetailValidation";
import { db } from "../db";
import { body, endpoint, ok, paginate, requireWorkspace } from "../helpers";
export const labelHandlers = [
  endpoint(
    "get",
    "/api/v1/workspaces/{workspaceId}/labels",
    ({ params, request }) => {
      requireWorkspace(String(params.workspaceId));
      return HttpResponse.json(paginate(request, db.labels));
    },
  ),
  endpoint(
    "post",
    "/api/v1/workspaces/{workspaceId}/labels",
    async ({ params, request }) => {
      requireWorkspace(String(params.workspaceId));
      const { name } = await body(
        request,
        z.object({ name: labelNameSchema }).strict(),
      );
      const existing = db.labels.find(
        (label) => label.name.toLowerCase() === name.toLowerCase(),
      );
      if (existing) return ok(existing);
      const created = { id: crypto.randomUUID(), name };
      db.labels.push(created);
      return ok(created);
    },
  ),
];
