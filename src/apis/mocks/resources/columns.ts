import { HttpResponse } from "msw";
import { columnInputSchema, columnOrderSchema, isValidColumnOrder } from "../../../schemas/board/columnSchema";
import { db } from "../db";
import {
  body,
  endpoint,
  noContent,
  ok,
  paginate,
  refuse,
  requireProject,
  requireWritableProject,
} from "../helpers";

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
      const project = requireWritableProject(String(params.projectId));
      const { columnIds } = await body(request, columnOrderSchema);
      const columns = db.columns.filter(
        (column) => column.projectId === project.id,
      );
      if (!isValidColumnOrder(columns, project.id, columnIds))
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
      const project = requireWritableProject(String(params.projectId));
      const created = {
        ...(await body(request, columnInputSchema)),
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
      requireWritableProject(existing.projectId);
      Object.assign(existing, await body(request, columnInputSchema));
      return ok(existing);
    },
  ),
  endpoint("delete", "/api/v1/columns/{columnId}", ({ params }) => {
    const existing = column(String(params.columnId));
    requireWritableProject(existing.projectId);
    if (db.tasks.some((task) => task.columnId === existing.id))
      refuse(409, "CONFLICT", "Move the tasks before deleting this column.");
    db.columns.splice(db.columns.indexOf(existing), 1);
    return noContent();
  }),
];
