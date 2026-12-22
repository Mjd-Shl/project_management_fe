import type { Session } from "../auth";
import type { components, paths } from "./schema";

export type ApiErrorResponse = components["schemas"]["ApiError"];
export type ApiErrorFields = NonNullable<ApiErrorResponse["error"]["fields"]>;
export type UploadProgressCallback = (loaded: number, total: number) => void;

export type ErrorPayload = Omit<ApiErrorResponse["error"], "fields"> & {
  fields?: Record<string, string | string[]>;
};

export type Method<P extends keyof paths> = Extract<
  keyof paths[P],
  "get" | "post" | "put" | "patch" | "delete"
>;

export type Operation<P extends keyof paths, M extends Method<P>> = paths[P][M];

export type Body<O> = O extends {
  requestBody: { content: { "application/json": infer B } };
}
  ? B
  : O extends { requestBody: { content: { "multipart/form-data": unknown } } }
  ? FormData
  : never;

export type PathParams<O> = O extends { parameters: { path: infer P } }
  ? { params: P }
  : { params?: never };

export type Query<O> = O extends { parameters: { query?: infer Q } } ? Q : never;

export type Options<O> = PathParams<O> &
  ([Body<O>] extends [never] ? { body?: never } : { body: Body<O> }) & {
    query?: Query<O>;
    signal?: AbortSignal;
    onUploadProgress?: UploadProgressCallback;
  } & (Result<O> extends Blob
    ? { responseType: "blob" }
    : { responseType?: never });

export type Result<O> = O extends { responses: infer R }
  ? {
    [S in keyof R]: S extends 200 | 201 | 204
    ? R[S] extends { content: { "application/json": infer D } }
    ? D
    : R[S] extends { content: { "application/octet-stream": unknown } }
    ? Blob
    : R[S] extends { content: { "text/csv": unknown } }
    ? Blob
    : void
    : never;
  }[keyof R]
  : never;

export type ApiClientConfig = {
  baseUrl?: string;
  fetch?: typeof fetch;
  onSignOut?: () => void;
};

export type SessionResponse = {
  data: Session;
};
