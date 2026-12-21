import { HttpResponse } from "msw";
import { z } from "zod";
import { db } from "../db";
import {
  body,
  endpoint,
  noContent,
  ok,
  paginate,
  refuse,
  requireProject,
} from "../helpers";

const columnInput = z.object({
  name: z.string().trim().min(1).max(60),
  position: z.number().int().nonnegative(),
  isDone: z.boolean().default(false),
});
function column(id: string) {
  return (
    db.columns.find((column) => column.id === id) ??
    refuse(404, "NOT_FOUND", "Column not found.")
  );
}
export const columnHandlers = [
  endpoint(
    "patch",
    "/api/v1/projects/{projectId}/columns/order",
    async ({ params, request }) => {
      const project = requireProject(String(params.projectId));
      if (project.archived)
        refuse(403, "FORBIDDEN", "Archived projects are read-only.");
      const { columnIds } = await body(
        request,
        z.object({ columnIds: z.array(z.string()).min(1) }),
      );
      const columns = db.columns.filter(
        (column) => column.projectId === project.id,
      );
      if (
        columnIds.length !== columns.length ||
        new Set(columnIds).size !== columnIds.length ||
        columnIds.some((id) => !columns.some((column) => column.id === id))
      )
        refuse(400, "VALIDATION", "Provide every project column exactly once.");
      columnIds.forEach((id, position) => {
        columns.find((column) => column.id === id)!.position = position;
      });
      return noContent();
    },
  ),
  endpoint(
    "get",
    "/api/v1/projects/{projectId}/columns",
    ({ params, request }) => {
      requireProject(String(params.projectId));
      return HttpResponse.json(
        paginate(
          request,
          db.columns
            .filter((column) => column.projectId === params.projectId)
            .sort((a, b) => a.position - b.position),
        ),
      );
    },
  ),
  endpoint(
    "post",
    "/api/v1/projects/{projectId}/columns",
    async ({ params, request }) => {
      const project = requireProject(String(params.projectId));
      const created = {
        ...(await body(request, columnInput)),
        id: crypto.randomUUID(),
        projectId: project.id,
      };
      db.columns.push(created);
      return ok(created);
    },
  ),
  endpoint(
    "patch",
    "/api/v1/columns/{columnId}",
    async ({ params, request }) => {
      const existing = column(String(params.columnId));
      Object.assign(existing, await body(request, columnInput));
      return ok(existing);
    },
  ),
  endpoint("delete", "/api/v1/columns/{columnId}", ({ params }) => {
    const existing = column(String(params.columnId));
    if (db.tasks.some((task) => task.columnId === existing.id))
      refuse(409, "CONFLICT", "Move the tasks before deleting this column.");
    db.columns.splice(db.columns.indexOf(existing), 1);
    return noContent();
  }),
];
