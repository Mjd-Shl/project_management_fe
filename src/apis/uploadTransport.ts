import type { UploadProgressCallback } from "../types/api/client";

// XHR supplies actual upload byte progress; authentication and refresh stay in the shared client.
export function uploadTransport(
  url: string,
  init: RequestInit,
  onProgress: UploadProgressCallback,
): Promise<Response> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    const clean = () => init.signal?.removeEventListener("abort", abort);
    xhr.open(init.method ?? "POST", url);
    xhr.withCredentials = init.credentials === "include";
    new Headers(init.headers).forEach((value, key) =>
      xhr.setRequestHeader(key, value),
    );
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded, event.total);
    };
    xhr.onload = () => {
      clean();
      resolve(
        new Response(xhr.status === 204 ? null : xhr.responseText, {
          status: xhr.status,
          statusText: xhr.statusText,
          headers: new Headers(
            xhr
              .getAllResponseHeaders()
              .trim()
              .split(/[\r\n]+/)
              .filter(Boolean)
              .map((line) => {
                const i = line.indexOf(":");
                return [line.slice(0, i), line.slice(i + 1).trim()] as [
                  string,
                  string,
                ];
              }),
          ),
        }),
      );
    };
    xhr.onerror = () => {
      clean();
      reject(new TypeError("Upload failed. Check your connection and retry."));
    };
    xhr.onabort = () => {
      clean();
      reject(new DOMException("Upload cancelled.", "AbortError"));
    };
    init.signal?.addEventListener("abort", abort, { once: true });
    if (init.signal?.aborted) {
      clean();
      reject(new DOMException("Upload cancelled.", "AbortError"));
      return;
    }
    xhr.send(init.body as XMLHttpRequestBodyInit);
  });
}
