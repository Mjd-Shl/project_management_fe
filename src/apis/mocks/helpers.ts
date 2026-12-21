import type { HttpResponseResolver } from "msw";
import { http, HttpResponse } from "msw";
import { z } from "zod";
import type { components, paths } from "../../types/api/schema";
import { db } from "./db";

export class MockError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Record<string, string[]>;
  constructor(
    status: number,
    code: string,
    message: string,
    fields?: Record<string, string[]>,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}
export function refuse(status: number, code: string, message: string): never {
  throw new MockError(status, code, message);
}
export function requireProject(id: string) {
  return (
    db.projects.find((project) => project.id === id) ??
    refuse(404, "NOT_FOUND", "Project not found.")
  );
}
export function requireWorkspace(id: string) {
  return (
    db.workspaces.find((workspace) => workspace.id === id) ??
    refuse(404, "NOT_FOUND", "Workspace not found.")
  );
}
export function requireTask(id: string) {
  return (
    db.tasks.find((task) => task.id === id) ??
    refuse(404, "NOT_FOUND", "Task not found.")
  );
}
export const ok = <T>(data: T) => HttpResponse.json({ data });
export const created = <T>(data: T) =>
  HttpResponse.json({ data }, { status: 201 });
export const noContent = () => new HttpResponse(null, { status: 204 });
export async function body<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<z.output<S>> {
  let value: unknown;
  try {
    value = await request.json();
  } catch {
    throw new MockError(400, "VALIDATION", "A valid JSON body is required.");
  }
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    const fields: Record<string, string[]> = {};
    for (const issue of parsed.error.issues)
      (fields[issue.path.join(".") || "body"] ??= []).push(issue.message);
    throw new MockError(
      400,
      "VALIDATION",
      "Please correct the invalid fields.",
      fields,
    );
  }
  return parsed.data;
}
export const permissions = {
  get canCreate() {
    return db.session.role !== "Viewer";
  },
  get canEdit() {
    return db.session.role !== "Viewer";
  },
  get canArchive() {
    return db.session.role !== "Viewer";
  },
  get canViewArchived() {
    return db.session.role !== "Viewer";
  },
};
export function paginate<T>(request: Request, rows: T[]) {
  const query = new URL(request.url).searchParams;
  const integer = (key: string, fallback: number, max: number) => {
    const raw = query.get(key);
    const value = raw === null ? fallback : Number(raw);
    if (!Number.isInteger(value) || value < 1 || value > max)
      refuse(400, "VALIDATION", `Invalid ${key}.`);
    return value;
  };
  const page = integer("page", 1, Number.MAX_SAFE_INTEGER);
  const perPage = integer("perPage", 20, 100);
  const search = query.get("search")?.trim().toLowerCase();
  const filtered = search
    ? rows.filter((row) => JSON.stringify(row).toLowerCase().includes(search))
    : rows;
  return {
    data: filtered.slice((page - 1) * perPage, page * perPage),
    meta: {
      page,
      perPage,
      total: filtered.length,
      totalPages: Math.ceil(filtered.length / perPage),
    },
  };
}
// Each caller declares one concrete contract operation. No URL-based behaviour inference.
export function endpoint<P extends keyof paths>(
  method: Extract<keyof paths[P], "get" | "post" | "patch" | "put" | "delete">,
  path: P,
  resolver: HttpResponseResolver,
  authenticated = true,
  allowViewerWrite = false,
) {
  return http[method](`*${path.replace(/\{(\w+)\}/g, ":$1")}`, async (info) => {
    try {
      if (
        authenticated &&
        (!db.session.active ||
          (info.request.headers.has("Authorization") &&
            info.request.headers.get("Authorization") !==
              "Bearer atlas-access-token"))
      ) {
        refuse(401, "UNAUTHORIZED", "Your session has expired.");
      }
      if (
        authenticated &&
        !allowViewerWrite &&
        method !== "get" &&
        db.session.role === "Viewer"
      )
        refuse(403, "FORBIDDEN", "Viewers cannot change this project.");
      return await resolver(info);
    } catch (error) {
      if (!(error instanceof MockError)) throw error;
      const payload: components["schemas"]["ApiError"] = {
        error: {
          code: error.code,
          message: error.message,
          ...(error.fields ? { fields: error.fields } : {}),
        },
      };
      return HttpResponse.json(payload, { status: error.status });
    }
  });
}
