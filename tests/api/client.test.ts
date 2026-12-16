import { describe, expect, it, vi } from "vitest";
import { ApiError, createApiClient } from "../../src/apis/client";
const path = "/api/v1/workspaces/{workspaceId}/projects";
const options = { params: { workspaceId: "atlas-studio" } };
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status });
const unauthorized = () =>
  json({ error: { code: "UNAUTHORIZED", message: "Session expired." } }, 401);
const session = () => json({ data: { accessToken: "new-token" } });
const success = () =>
  json({
    data: [],
    meta: { page: 1, perPage: 20, total: 0, totalPages: 0, permissions: {} },
  });
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("typed API client", () => {
  it("attaches the access token, shares the response envelope, refreshes once and retries", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(session())
      .mockResolvedValueOnce(success());
    const api = createApiClient({ fetch: fetcher });
    api.setAccessToken("old-token");
    expect(await api.request(path, "get", options)).toMatchObject({
      data: [],
      meta: { page: 1 },
    });
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(
      new Headers(fetcher.mock.calls[0][1]?.headers).get("Authorization"),
    ).toBe("Bearer old-token");
    expect(fetcher.mock.calls[1][0]).toBe("/api/v1/auth/refresh");
    expect(
      new Headers(fetcher.mock.calls[2][1]?.headers).get("Authorization"),
    ).toBe("Bearer new-token");
  });

  it("refreshes on /auth/me", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(session())
      .mockResolvedValueOnce(json({ data: { id: "ali" } }));
    const api = createApiClient({ fetch: fetcher });
    await api.request("/api/v1/me", "get", {});
    expect(fetcher.mock.calls.map((call) => call[0])).toEqual([
      "/api/v1/me",
      "/api/v1/auth/refresh",
      "/api/v1/me",
    ]);
  });

  it.each(["login", "refresh", "logout"] as const)(
    "does not recursively refresh /auth/%s",
    async (action) => {
      const fetcher = vi
        .fn<typeof fetch>()
        .mockImplementation(async () => unauthorized());
      const api = createApiClient({ fetch: fetcher });
      const promise =
        action === "login"
          ? api.request("/api/v1/auth/login", "post", {
              body: { email: "ali@atlas.studio", password: "demo" },
            })
          : action === "refresh"
            ? api.request("/api/v1/auth/refresh", "post", {})
            : api.request("/api/v1/auth/logout", "post", {});
      await expect(promise).rejects.toMatchObject({ status: 401 });
      expect(fetcher).toHaveBeenCalledTimes(1);
    },
  );

  it.each([401, 403])(
    "signs out once when refresh returns %i",
    async (status) => {
      const onSignOut = vi.fn();
      const fetcher = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(unauthorized())
        .mockResolvedValueOnce(
          json(
            { error: { code: "EXPIRED", message: "Sign in again." } },
            status,
          ),
        )
        .mockResolvedValueOnce(unauthorized());
      const api = createApiClient({ fetch: fetcher, onSignOut });
      api.setAccessToken("old");
      await expect(api.request(path, "get", options)).rejects.toMatchObject({
        status,
      });
      await expect(api.request("/api/v1/me", "get", {})).rejects.toMatchObject({
        status: 401,
      });
      expect(onSignOut).toHaveBeenCalledTimes(1);
      expect(
        new Headers(fetcher.mock.calls[2][1]?.headers).has("Authorization"),
      ).toBe(false);
    },
  );

  it.each(["offline", "server"] as const)(
    "preserves the session after a transient %s refresh failure",
    async (kind) => {
      const onSignOut = vi.fn();
      const fetcher = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(unauthorized());
      if (kind === "offline")
        fetcher.mockRejectedValueOnce(new TypeError("Failed to fetch"));
      else
        fetcher.mockResolvedValueOnce(
          json({ error: { code: "UNAVAILABLE", message: "Try later." } }, 503),
        );
      fetcher.mockResolvedValueOnce(success());
      const api = createApiClient({ fetch: fetcher, onSignOut });
      api.setAccessToken("old");
      await expect(api.request(path, "get", options)).rejects.toBeInstanceOf(
        kind === "offline" ? TypeError : ApiError,
      );
      expect(onSignOut).not.toHaveBeenCalled();
      await api.request(path, "get", options);
      expect(
        new Headers(fetcher.mock.calls[2][1]?.headers).get("Authorization"),
      ).toBe("Bearer old");
    },
  );

  it("shares one refresh between simultaneous 401s", async () => {
    const refresh = deferred<Response>();
    const refreshing = deferred<void>();
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementation(async (url, init) => {
        if (String(url).endsWith("/refresh")) {
          refreshing.resolve();
          return refresh.promise;
        }
        return new Headers(init?.headers).get("Authorization") ===
          "Bearer new-token"
          ? success()
          : unauthorized();
      });
    const api = createApiClient({ fetch: fetcher });
    api.setAccessToken("old");
    const pending = Promise.all([
      api.request(path, "get", options),
      api.request(path, "get", options),
    ]);
    await refreshing.promise;
    refresh.resolve(session());
    await pending;
    expect(
      fetcher.mock.calls.filter(([url]) => String(url).endsWith("/refresh")),
    ).toHaveLength(1);
  });

  it("retries a late 401 with the new token after refreshPromise has already cleared", async () => {
    const late401 = deferred<Response>();
    let initial = 0;
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementation(async (url, init) => {
        if (String(url).endsWith("/refresh")) return session();
        if (
          new Headers(init?.headers).get("Authorization") === "Bearer new-token"
        )
          return success();
        initial++;
        return initial === 1 ? late401.promise : unauthorized();
      });
    const api = createApiClient({ fetch: fetcher });
    api.setAccessToken("old");
    const late = api.request(path, "get", options);
    await api.request(path, "get", options);
    late401.resolve(unauthorized());
    await late;
    expect(
      fetcher.mock.calls.filter(([url]) => String(url).endsWith("/refresh")),
    ).toHaveLength(1);
  });

  it("uses an externally changed token without starting a refresh", async () => {
    const response = deferred<Response>();
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(() => response.promise)
      .mockResolvedValueOnce(success());
    const api = createApiClient({ fetch: fetcher });
    api.setAccessToken("old");
    const pending = api.request(path, "get", options);
    api.setAccessToken("replacement");
    response.resolve(unauthorized());
    await pending;
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(
      new Headers(fetcher.mock.calls[1][1]?.headers).get("Authorization"),
    ).toBe("Bearer replacement");
  });

  it("signs out only once when two retries both fail", async () => {
    const refresh = deferred<Response>();
    const refreshing = deferred<void>();
    const onSignOut = vi.fn();
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async (url) => {
      if (String(url).endsWith("/refresh")) {
        refreshing.resolve();
        return refresh.promise;
      }
      return unauthorized();
    });
    const api = createApiClient({ fetch: fetcher, onSignOut });
    api.setAccessToken("old");
    const pending = Promise.allSettled([
      api.request(path, "get", options),
      api.request(path, "get", options),
    ]);
    await refreshing.promise;
    refresh.resolve(session());
    expect(
      (await pending).every((result) => result.status === "rejected"),
    ).toBe(true);
    expect(onSignOut).toHaveBeenCalledTimes(1);
    expect(
      fetcher.mock.calls.filter(([url]) => String(url).endsWith("/refresh")),
    ).toHaveLength(1);
  });

  it("does not resurrect a session signed out during refresh", async () => {
    const refresh = deferred<Response>(),
      refreshing = deferred<void>();
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async (url) => {
      if (String(url).endsWith("/refresh")) {
        refreshing.resolve();
        return refresh.promise;
      }
      return unauthorized();
    });
    const onSignOut = vi.fn();
    const api = createApiClient({ fetch: fetcher, onSignOut });
    const pending = api.request(path, "get", options);
    const rejected = expect(pending).rejects.toMatchObject({ status: 401 });
    await refreshing.promise;
    api.signOut();
    refresh.resolve(session());
    await rejected;
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it("preserves nested server messages and field errors", async () => {
    const fields = { name: ["Already taken."] };
    const api = createApiClient({
      fetch: async () =>
        json(
          {
            error: {
              code: "VALIDATION",
              message: "Fix the project name.",
              fields,
            },
          },
          400,
        ),
    });
    await expect(api.request(path, "get", options)).rejects.toMatchObject({
      status: 400,
      code: "VALIDATION",
      message: "Fix the project name.",
      fields,
    });
  });

  it("handles non-JSON errors and rejects malformed successful JSON", async () => {
    const api = createApiClient({
      fetch: async () =>
        new Response("<html>Bad gateway</html>", { status: 502 }),
    });
    await expect(api.request(path, "get", options)).rejects.toMatchObject({
      status: 502,
      code: "HTTP_ERROR",
    });
    const malformed = createApiClient({ fetch: async () => new Response("{") });
    await expect(malformed.request(path, "get", options)).rejects.toMatchObject(
      { code: "INVALID_RESPONSE" },
    );
  });

  it("serializes typed pagination and filters, including false, with URL encoding", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(success());
    const api = createApiClient({
      baseUrl: "https://api.example.test/",
      fetch: fetcher,
    });
    await api.request(path, "get", {
      params: { workspaceId: "atlas/studio" },
      query: { page: 2, perPage: 5, archived: false, search: "design & UX" },
    });
    const url = new URL(String(fetcher.mock.calls[0][0]));
    expect(url.pathname).toBe("/api/v1/workspaces/atlas%2Fstudio/projects");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      page: "2",
      perPage: "5",
      archived: "false",
      search: "design & UX",
    });
  });

  it("passes request abort signals to the transport", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(success());
    const api = createApiClient({ fetch: fetcher });
    const controller = new AbortController();

    await api.request(path, "get", {
      ...options,
      signal: controller.signal,
    });

    expect(fetcher.mock.calls[0][1]?.signal).toBe(controller.signal);
  });
});

it("sends FormData without a JSON content type or serialization", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(
      new Response(
        JSON.stringify({
          data: { name: "receipt.pdf", mimeType: "application/pdf", size: 8 },
        }),
        { headers: { "Content-Type": "application/json" } },
      ),
    );
  const client = createApiClient({ baseUrl: "http://localhost", fetch });
  client.setAccessToken("access");
  const body = new FormData();
  body.append(
    "file",
    new File(["%PDF-1.7"], "receipt.pdf", { type: "application/pdf" }),
  );
  await client.request("/api/v1/expenses/{expenseId}/receipt", "post", {
    params: { expenseId: "item/1" },
    body,
  });
  expect(fetch.mock.calls[0][0]).toBe(
    "http://localhost/api/v1/expenses/item%2F1/receipt",
  );
  const options = fetch.mock.calls[0][1];
  expect(options.body).toBe(body);
  expect(options.headers).not.toHaveProperty("Content-Type");
  expect(options.headers.Authorization).toBe("Bearer access");
  expect(options.credentials).toBe("include");
});
it("refreshes and retries blob downloads with the new bearer token", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({ error: { code: "UNAUTHORIZED", message: "Expired" } }),
        { status: 401 },
      ),
    )
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ data: { accessToken: "new-token" } }), {
        headers: { "Content-Type": "application/json" },
      }),
    )
    .mockResolvedValueOnce(
      new Response("%PDF-1.7", {
        headers: { "Content-Type": "application/pdf" },
      }),
    );
  const client = createApiClient({ baseUrl: "http://localhost", fetch });
  client.setAccessToken("old-token");
  const blob = await client.request(
    "/api/v1/expenses/{expenseId}/receipt",
    "get",
    { params: { expenseId: "expense-1" }, responseType: "blob" },
  );
  expect(blob).toBeInstanceOf(Blob);
  expect(await blob.text()).toBe("%PDF-1.7");
  expect(fetch).toHaveBeenCalledTimes(3);
  expect(fetch.mock.calls[1][0]).toBe("http://localhost/api/v1/auth/refresh");
  expect(fetch.mock.calls[2][1].headers.Authorization).toBe("Bearer new-token");
});
