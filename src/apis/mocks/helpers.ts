import type { HttpResponseResolver } from "msw";
import { http, HttpResponse } from "msw";
import { z } from "zod";
import type { paths } from "../../types/api/schema";
import type { ApiErrorFields, ApiErrorResponse, Method } from "../../types/api/client";
import type { MockProject, UploadKind } from "../../types/api/mocks";
import { uploadedFileSchema } from "../../schemas/api/uploadedFileSchema";
import { paginationSchema } from "../../schemas/common/querySchema";
import { MOCK_ACCESS_TOKEN, canWrite } from "./permissions";
import { db } from "./db";

export class MockError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: ApiErrorFields;
  constructor(
    status: number,
    code: string,
    message: string,
    fields?: ApiErrorFields,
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
export function requireWritableProject(id: string) {
  const project = requireProject(id);
  if (project.archived) refuse(403, "FORBIDDEN", "Archived projects are read-only.");
  return project;
}

export function requireWritableTask(id: string) {
  const task = requireTask(id);
  if (task.archived) refuse(404, "NOT_FOUND", "Task is archived.");
  requireWritableProject(task.projectId);
  return task;
}

export function requireWritableDiscussion(id: string) {
  const task = requireTask(id);
  if (task.archived || requireProject(task.projectId).archived)
    refuse(403, "FORBIDDEN", "Archived tasks and projects are read-only.");
  return task;
}

export function hasProjectMember(project: MockProject, id: string) {
  return project.members.some((member) => member.id === id);
}

export async function uploadedFile(request: Request, kind: UploadKind) {
  const receipt = kind === "receipt";
  const data = await request.formData().catch(() =>
    refuse(400, "VALIDATION", receipt ? "Send the receipt as multipart form data." : "Choose a file."),
  );
  const parsed = uploadedFileSchema(kind).safeParse(data.getAll("file"));
  if (!parsed.success) refuse(400, "VALIDATION", parsed.error.issues[0].message);
  return parsed.data;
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
    const fields: ApiErrorFields = {};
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
    return canWrite(db.session.role);
  },
  get canEdit() {
    return canWrite(db.session.role);
  },
  get canArchive() {
    return canWrite(db.session.role);
  },
  get canViewArchived() {
    return canWrite(db.session.role);
  },
};
export function paginate<T>(request: Request, rows: T[]) {
  const query = new URL(request.url).searchParams;
  const parsed = paginationSchema.safeParse({
    page: query.get("page") ?? undefined,
    perPage: query.get("perPage") ?? undefined,
  });
  if (!parsed.success)
    refuse(400, "VALIDATION", `Invalid ${String(parsed.error.issues[0].path[0])}.`);
  const { page, perPage } = parsed.data;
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
  method: Method<P>,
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
              `Bearer ${MOCK_ACCESS_TOKEN}`))
      ) {
        refuse(401, "UNAUTHORIZED", "Your session has expired.");
      }
      if (
        authenticated &&
        !allowViewerWrite &&
        method !== "get" &&
        !canWrite(db.session.role)
      )
        refuse(403, "FORBIDDEN", "Viewers cannot change this project.");
      return await resolver(info);
    } catch (error) {
      if (!(error instanceof MockError)) throw error;
      const payload: ApiErrorResponse = {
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
