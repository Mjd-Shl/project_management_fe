import { uploadTransport } from "./uploadTransport";
import type { paths, components } from "./schema";

export type ErrorPayload = Omit<components["schemas"]["ApiError"]["error"], "fields"> & {
  fields?: Record<string, string | string[]>;
};
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Record<string, string[]>;
  constructor(status: number, payload: ErrorPayload) {
    super(payload.message);
    this.name = "ApiError";
    this.status = status;
    this.code = payload.code;
    this.fields = payload.fields && Object.fromEntries(
      Object.entries(payload.fields).map(([field, messages]) => [field, typeof messages === "string" ? [messages] : messages]),
    );
  }
}
type Method<P extends keyof paths> = Extract<
  keyof paths[P],
  "get" | "post" | "put" | "patch" | "delete"
>;
type Operation<P extends keyof paths, M extends Method<P>> = paths[P][M];
type Body<O> = O extends {
  requestBody: { content: { "application/json": infer B } };
}
  ? B
  : O extends { requestBody: { content: { "multipart/form-data": unknown } } }
    ? FormData
    : never;
type PathParams<O> = O extends { parameters: { path: infer P } }
  ? { params: P }
  : { params?: never };
type Query<O> = O extends { parameters: { query?: infer Q } } ? Q : never;
type Options<O> = PathParams<O> &
  ([Body<O>] extends [never] ? { body?: never } : { body: Body<O> }) & {
    query?: Query<O>;
    signal?: AbortSignal;
    onUploadProgress?: (loaded: number, total: number) => void;
  } & (Result<O> extends Blob
    ? { responseType: "blob" }
    : { responseType?: never });
type Result<O> = O extends { responses: infer R }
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

export function createApiClient(
  config: {
    baseUrl?: string;
    fetch?: typeof fetch;
    onSignOut?: () => void;
  } = {},
) {
  let accessToken: string | null = null;
  let refreshPromise: Promise<void> | undefined;
  let sessionVersion = 0;
  let signOutNotified = false;
  const transport = config.fetch ?? globalThis.fetch.bind(globalThis);
  const url = (path: string) =>
    `${(config.baseUrl ?? "").replace(/\/$/, "")}${path}`;
  function signOut() {
    if (signOutNotified) return;
    signOutNotified = true;
    sessionVersion++;
    accessToken = null;
    config.onSignOut?.();
  }
  async function read(response: Response, asBlob = false): Promise<unknown> {
    if (response.ok && asBlob) return response.blob();
    const text = await response.text();
    let value: unknown;
    try {
      value = text ? JSON.parse(text) : undefined;
    } catch {
      value = undefined;
    }
    if (!response.ok) {
      const error = (value as components["schemas"]["ApiError"] | undefined)
        ?.error;
      throw new ApiError(response.status, {
        code: typeof error?.code === "string" ? error.code : "HTTP_ERROR",
        message:
          typeof error?.message === "string"
            ? error.message
            : `Request failed (${response.status}).`,
        fields: error?.fields,
      });
    }
    if (text && value === undefined)
      throw new ApiError(response.status, {
        code: "INVALID_RESPONSE",
        message: "The API returned invalid JSON.",
      });
    return value;
  }
  async function refresh() {
    if (!refreshPromise) {
      const version = sessionVersion;
      refreshPromise = (async () => {
        const response = await transport(url("/api/v1/auth/refresh"), {
          method: "POST",
          credentials: "include",
          headers: { Accept: "application/json" },
        });
        if (
          (response.status === 401 || response.status === 403) &&
          version === sessionVersion
        )
          signOut();
        const session = (await read(response)) as {
          data: components["schemas"]["Session"];
        };
        if (
          typeof session?.data?.accessToken !== "string" ||
          !session.data.accessToken
        ) {
          throw new ApiError(502, {
            code: "INVALID_SESSION",
            message: "The refresh response is missing an access token.",
          });
        }
        // Ignore a refresh belonging to a session that has since signed out or changed.
        if (version === sessionVersion) {
          accessToken = session.data.accessToken;
          sessionVersion++;
        }
      })().finally(() => {
        refreshPromise = undefined;
      });
    }
    return refreshPromise;
  }
  return {
    setAccessToken(token: string | null) {
      accessToken = token;
      sessionVersion++;
      signOutNotified = token === null;
    },
    signOut,
    async request<P extends keyof paths, M extends Method<P>>(
      path: P,
      method: M,
      options: Options<Operation<P, M>>,
    ): Promise<Result<Operation<P, M>>> {
      let endpoint: string = path;
      for (const [key, value] of Object.entries(options.params ?? {}))
        endpoint = endpoint.replace(
          `{${key}}`,
          encodeURIComponent(String(value)),
        );
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(options.query ?? {})) {
        if (value !== undefined && value !== null)
          query.set(key, String(value));
      }
      if (query.size) endpoint += `?${query}`;
      const send = () =>
        (options.onUploadProgress
          ? (input: string, init: RequestInit) =>
              uploadTransport(input, init, options.onUploadProgress!)
          : transport)(url(endpoint), {
          method: method.toUpperCase(),
          credentials: "include",
          signal: options.signal,
          headers: {
            Accept:
              options.responseType === "blob" ? "*/*" : "application/json",
            ...(options.body === undefined || options.body instanceof FormData
              ? {}
              : { "Content-Type": "application/json" }),
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
          body:
            options.body === undefined
              ? undefined
              : options.body instanceof FormData
                ? options.body
                : JSON.stringify(options.body),
        });
      const version = sessionVersion;
      let response = await send();
      const skipRefresh = [
        "/api/v1/auth/login",
        "/api/v1/auth/refresh",
        "/api/v1/auth/logout",
      ].includes(path);
      if (response.status === 401 && !skipRefresh && !signOutNotified) {
        // A late 401 may belong to the old token after another request refreshed it.
        if (version === sessionVersion) await refresh();
        if (signOutNotified)
          return (await read(
            response,
            options.responseType === "blob",
          )) as Result<Operation<P, M>>;
        const retryVersion = sessionVersion;
        response = await send();
        if (response.status === 401 && retryVersion === sessionVersion)
          signOut();
      }
      return (await read(response, options.responseType === "blob")) as Result<
        Operation<P, M>
      >;
    },
  };
}
