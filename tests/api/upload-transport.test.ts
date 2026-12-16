import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApiClient } from "../../src/apis/client";
import { uploadTransport } from "../../src/apis/uploadTransport";
class UploadXHR {
  static instances: UploadXHR[] = [];
  upload: {
    onprogress:
      | ((event: {
          loaded: number;
          total: number;
          lengthComputable: boolean;
        }) => void)
      | null;
  } = { onprogress: null };
  withCredentials = false;
  headers: Record<string, string> = {};
  status = 200;
  statusText = "OK";
  responseText = '{"data":{"ok":true}}';
  body: unknown;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;
  constructor() {
    UploadXHR.instances.push(this);
  }
  open = vi.fn();
  setRequestHeader(key: string, value: string) {
    this.headers[key] = value;
  }
  getAllResponseHeaders() {
    return "Content-Type: application/json\r\n";
  }
  send(body: unknown) {
    this.body = body;
  }
  abort() {
    this.onabort?.();
  }
  complete(status = 200, body = this.responseText) {
    this.status = status;
    this.responseText = body;
    this.onload?.();
  }
}
beforeEach(() => {
  UploadXHR.instances = [];
  vi.stubGlobal("XMLHttpRequest", UploadXHR);
});
afterEach(() => vi.unstubAllGlobals());
describe("upload transport and shared authentication", () => {
  it("reports actual bytes and keeps credentials, headers and multipart body", async () => {
    const progress = vi.fn(),
      body = new FormData();
    const result = uploadTransport(
      "http://localhost/upload",
      {
        method: "POST",
        credentials: "include",
        headers: { Authorization: "Bearer token" },
        body,
      },
      progress,
    );
    const xhr = UploadXHR.instances[0];
    expect(xhr.withCredentials).toBe(true);
    expect(xhr.headers.authorization).toBe("Bearer token");
    expect(xhr.body).toBe(body);
    xhr.upload.onprogress?.({ loaded: 25, total: 100, lengthComputable: true });
    expect(progress).toHaveBeenCalledWith(25, 100);
    xhr.complete();
    expect(await (await result).json()).toEqual({ data: { ok: true } });
  });
  it("rejects aborted and failed uploads", async () => {
    const controller = new AbortController();
    const result = uploadTransport(
      "http://localhost/upload",
      { signal: controller.signal },
      vi.fn(),
    );
    const failed = expect(result).rejects.toMatchObject({ name: "AbortError" });
    controller.abort();
    await failed;
    const network = uploadTransport("http://localhost/upload", {}, vi.fn());
    const networkFailure = expect(network).rejects.toThrow("Upload failed");
    UploadXHR.instances[1].onerror?.();
    await networkFailure;
  });
  it("refreshes once and retries an upload through the existing API client", async () => {
    const refresh = vi.fn(
        async () =>
          new Response('{"data":{"accessToken":"new-token"}}', { status: 200 }),
      ),
      client = createApiClient({ baseUrl: "http://localhost", fetch: refresh });
    client.setAccessToken("old-token");
    const body = new FormData();
    const result = client.request(
      "/api/v1/tasks/{taskId}/attachments",
      "post",
      { params: { taskId: "task-1" }, body, onUploadProgress: vi.fn() },
    );
    expect(UploadXHR.instances[0].headers.authorization).toBe(
      "Bearer old-token",
    );
    UploadXHR.instances[0].complete(
      401,
      '{"error":{"code":"UNAUTHORIZED","message":"Expired"}}',
    );
    await vi.waitFor(() => expect(UploadXHR.instances).toHaveLength(2));
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(UploadXHR.instances[1].headers.authorization).toBe(
      "Bearer new-token",
    );
    UploadXHR.instances[1].complete(200, '{"data":{"id":"uploaded"}}');
    expect(await result).toMatchObject({ data: { id: "uploaded" } });
  });
});
