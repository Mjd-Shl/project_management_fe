// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useGlobalSearch } from "../../src/hooks/search/useGlobalSearch";
const api = vi.hoisted(() => ({ search: vi.fn() }));
vi.mock("../../src/apis/search/globalSearchApi", () => ({
  searchWorkspace: api.search,
}));
const result = (name: string) => ({
  projects: [{ id: name, name, key: name }],
  tasks: [],
});
function deferred() {
  let resolve!: (value: ReturnType<typeof result>) => void;
  const promise = new Promise<ReturnType<typeof result>>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
beforeEach(() => {
  vi.useFakeTimers();
  api.search.mockReset().mockResolvedValue(result("ready"));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
it("shows Searching immediately and sends one request 250 ms after the last change", async () => {
  const hook = renderHook(
    ({ q, revision }) => useGlobalSearch(q, revision, true, "atlas-studio"),
    { initialProps: { q: "w", revision: 1 } },
  );
  expect(hook.result.current.searching).toBe(true);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(249);
  });
  expect(api.search).not.toHaveBeenCalled();
  hook.rerender({ q: "web", revision: 2 });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(249);
  });
  expect(api.search).not.toHaveBeenCalled();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1);
  });
  expect(api.search).toHaveBeenCalledTimes(1);
  expect(api.search.mock.calls[0][0]).toBe("web");
  expect(hook.result.current.searching).toBe(false);
});
it("ignores an old response even when the transport ignores cancellation", async () => {
  const old = deferred(),
    newest = deferred();
  api.search
    .mockReturnValueOnce(old.promise)
    .mockReturnValueOnce(newest.promise);
  const hook = renderHook(
    ({ q, revision }) => useGlobalSearch(q, revision, true, "atlas-studio"),
    { initialProps: { q: "old", revision: 1 } },
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(250);
  });
  const signal = api.search.mock.calls[0][1] as AbortSignal;
  hook.rerender({ q: "new", revision: 2 });
  expect(signal.aborted).toBe(true);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(250);
    newest.resolve(result("new"));
  });
  await act(async () => {
    old.resolve(result("old"));
  });
  expect(hook.result.current.data.projects[0].name).toBe("new");
});
it("clears prior results immediately, including when returning to an earlier query", async () => {
  const hook = renderHook(
    ({ q, revision }) => useGlobalSearch(q, revision, true, "atlas-studio"),
    { initialProps: { q: "a", revision: 1 } },
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(250);
  });
  expect(hook.result.current.data.projects).toHaveLength(1);
  hook.rerender({ q: "b", revision: 2 });
  hook.rerender({ q: "a", revision: 3 });
  expect(hook.result.current.searching).toBe(true);
  expect(hook.result.current.data.projects).toEqual([]);
});
it("cancels debounce on close and never sends blank searches", async () => {
  const hook = renderHook(({ q, open }) => useGlobalSearch(q, 1, open, "atlas-studio"), {
    initialProps: { q: "WEB", open: true },
  });
  hook.rerender({ q: "WEB", open: false });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });
  hook.rerender({ q: "   ", open: true });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });
  expect(api.search).not.toHaveBeenCalled();
});
