// @vitest-environment jsdom
// @vitest-environment-options {"url":"http://localhost/"}
// These feature tests exercise authenticated screens; session behavior has dedicated coverage.
vi.mock('../../src/services/auth/authSession', () => ({
  useSession: () => ({ status: 'authenticated', user: { id: 'ali', name: 'Ali' } }),
  restoreSession: vi.fn().mockResolvedValue(undefined),
  logout: vi.fn().mockResolvedValue(undefined),
}))
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { Blob as NativeBlob, File as NativeFile } from "node:buffer";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import App from "../../src/App";
import { db, resetDb } from "../../src/apis/mocks/db";
import { handlers } from "../../src/apis/mocks/handlers";
// jsdom and Node FormData use different realms; exercise multipart through MSW fetch here.
// upload-transport.test.ts verifies the actual XHR byte events and authentication path.
vi.mock("../../src/apis/uploadTransport", () => ({
  uploadTransport: async (
    url: string,
    init: RequestInit,
    progress: (loaded: number, total: number) => void,
  ) => {
    progress(25, 100);
    const response = await globalThis.fetch(url, init);
    progress(100, 100);
    return response;
  },
}));
vi.mock("../../src/apis", async () => {
  const { createApiClient } = await import("../../src/apis/client");
  return {
    api: createApiClient({
      baseUrl: "http://localhost",
      fetch: (input, init) => globalThis.fetch(input, init),
    }),
    workspaceId: "atlas-studio",
  };
});
const server = setupServer(...handlers);
let writes: { method: string; path: string; body?: { body?: string } }[] = [];
beforeAll(async () => {
  const form = await new Request("http://localhost", {
    method: "POST",
    body: "",
  })
    .formData()
    .catch(async () =>
      new Request("http://localhost", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "",
      }).formData(),
    );
  vi.stubGlobal("FormData", form.constructor);
  vi.stubGlobal("File", NativeFile);
  vi.stubGlobal("Blob", NativeBlob);
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: vi.fn(() => "blob:attachment-test"),
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: vi.fn(),
  });
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
  server.listen({ onUnhandledFrame: "error" });
  server.events.on("request:start", async ({ request }) => {
    if (request.method !== "GET")
      writes.push({
        method: request.method,
        path: new URL(request.url).pathname,
        body: request.headers.get("Content-Type")?.includes("application/json")
          ? await request.clone().json()
          : undefined,
      });
  });
});
afterAll(() => {
  server.close();
  vi.unstubAllGlobals();
});
beforeEach(() => {
  resetDb();
  writes = [];
  window.history.replaceState(
    {},
    "",
    "/projects/website-redesign/tasks/WEB-18",
  );
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
  vi.useRealTimers();
});
async function show() {
  render(<App />);
  // Task details and discussion load separately; wait for each visible section.
  await screen.findByLabelText("Title");
  await screen.findByLabelText("Add a comment");
  return userEvent.setup();
}
const discussion = () =>
  within(screen.getByRole("region", { name: "Comments and activity" }));
function gate() {
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { wait, release };
}
describe("TL-130 discussion UI", () => {
  it("opens and filters the mention picker and sends the selected identity", async () => {
    const user = await show();
    await user.type(screen.getByLabelText("Add a comment"), "Hello @may");
    expect(screen.getByRole("option", { name: "Maya Khoury" })).toBeTruthy();
    expect(screen.queryByRole("option", { name: "Omar Haddad" })).toBeNull();
    await user.keyboard("{Enter}");
    expect(
      (screen.getByLabelText("Add a comment") as HTMLTextAreaElement).value,
    ).toBe("Hello @Maya Khoury ");
    await user.click(screen.getByRole("button", { name: "Post comment" }));
    await waitFor(() =>
      expect(db.comments.at(-1)?.body).toBe("Hello @[Maya Khoury](maya)"),
    );
    expect(
      writes.find((item) => item.path.endsWith("/comments"))?.body?.body,
    ).toBe("Hello @[Maya Khoury](maya)");
    expect(discussion().getByText("@Maya Khoury").tagName).toBe("MARK");
  });
  it("supports mouse selection, keyboard navigation and Escape without closing the panel", async () => {
    const user = await show();
    await user.type(screen.getByLabelText("Add a comment"), "@");
    await user.keyboard("{ArrowDown}{Escape}");
    expect(
      screen.queryByRole("listbox", { name: "Project members" }),
    ).toBeNull();
    expect(screen.getByRole("dialog")).toBeTruthy();
    await user.type(screen.getByLabelText("Add a comment"), "om");
    await user.click(screen.getByRole("option", { name: "Omar Haddad" }));
    expect(
      (screen.getByLabelText("Add a comment") as HTMLTextAreaElement).value,
    ).toBe("@Omar Haddad ");
  });
  it("shows own comment optimistically before a delayed response", async () => {
    const delayed = gate();
    server.use(
      http.post("*/api/v1/tasks/:taskId/comments", async () => {
        await delayed.wait;
        return undefined;
      }),
    );
    const user = await show();
    await user.type(
      screen.getByLabelText("Add a comment"),
      "Immediate comment",
    );
    await user.click(screen.getByRole("button", { name: "Post comment" }));
    expect(
      discussion().getByText("Immediate comment", { selector: "p" }),
    ).toBeTruthy();
    expect(discussion().getByText("Sending...")).toBeTruthy();
    expect(db.comments.some((item) => item.body === "Immediate comment")).toBe(
      false,
    );
    delayed.release();
    await waitFor(() =>
      expect(discussion().queryByText("Sending...")).toBeNull(),
    );
  });
  it("rolls back a failed comment and preserves the draft for retry", async () => {
    let fail = true;
    server.use(
      http.post("*/api/v1/tasks/:taskId/comments", () =>
        fail
          ? HttpResponse.json(
              { error: { code: "FAIL", message: "Comment unavailable." } },
              { status: 500 },
            )
          : undefined,
      ),
    );
    const user = await show();
    await user.type(screen.getByLabelText("Add a comment"), "Keep my draft");
    await user.click(screen.getByRole("button", { name: "Post comment" }));
    expect(await screen.findByText("Comment unavailable.")).toBeTruthy();
    expect(
      discussion().queryByText("Keep my draft", { selector: "p" }),
    ).toBeNull();
    expect(
      (screen.getByLabelText("Add a comment") as HTMLTextAreaElement).value,
    ).toBe("Keep my draft");
    fail = false;
    await user.click(screen.getByRole("button", { name: "Post comment" }));
    await waitFor(() => expect(db.comments.at(-1)?.body).toBe("Keep my draft"));
  });
  it("validates an empty comment without a request", async () => {
    const user = await show();
    await user.click(screen.getByRole("button", { name: "Post comment" }));
    expect(await screen.findByText("Write a comment.")).toBeTruthy();
    expect(writes).toHaveLength(0);
  });
  it("edits and deletes only the current user’s comments", async () => {
    db.comments.push({
      id: "own",
      taskId: "task-1",
      authorId: "ali",
      body: "Own comment",
      createdAt: new Date().toISOString(),
    });
    const user = await show();
    expect(
      screen.getAllByRole("button", { name: "Edit comment" }),
    ).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Edit comment" }));
    await user.clear(screen.getByLabelText("Edit comment"));
    await user.type(screen.getByLabelText("Edit comment"), "Revised comment");
    await user.click(screen.getByRole("button", { name: "Save comment" }));
    await waitFor(() =>
      expect(db.comments.find((item) => item.id === "own")?.body).toBe(
        "Revised comment",
      ),
    );
    await user.click(screen.getByRole("button", { name: "Delete comment" }));
    await user.click(screen.getByRole("button", { name: "Confirm delete" }));
    await waitFor(() =>
      expect(db.comments.some((item) => item.id === "own")).toBe(false),
    );
  });
  it("switches between all, comments and activity", async () => {
    const user = await show();
    expect(
      discussion().getByText("The page inventory is ready for review."),
    ).toBeTruthy();
    expect(discussion().getByText(/Created the task/)).toBeTruthy();
    await user.selectOptions(
      screen.getByLabelText("Show task history"),
      "activity",
    );
    expect(
      discussion().queryByText("The page inventory is ready for review."),
    ).toBeNull();
    await user.selectOptions(
      screen.getByLabelText("Show task history"),
      "comments",
    );
    expect(discussion().queryByText(/Created the task/)).toBeNull();
  });
  it("refetches other people’s comments on window focus", async () => {
    await show();
    db.comments.push({
      id: "remote",
      taskId: "task-1",
      authorId: "omar",
      body: "Remote comment",
      createdAt: new Date().toISOString(),
    });
    expect(screen.queryByText("Remote comment")).toBeNull();
    fireEvent(window, new Event("focus"));
    expect(await screen.findByText("Remote comment")).toBeTruthy();
  });
  it("refetches every 30 seconds and removes its timer when closed", async () => {
    const user = await show();
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] }); // remount under the controlled interval clock
    cleanup();
    const intervals = vi.spyOn(window, "setInterval"),
      clears = vi.spyOn(window, "clearInterval");
    render(<App />);
    await screen.findByLabelText("Add a comment");
    const pollIndex = intervals.mock.calls.findIndex(
        (call) => call[1] === 30000,
      ),
      pollId = intervals.mock.results[pollIndex].value;
    db.comments.push({
      id: "poll",
      taskId: "task-1",
      authorId: "omar",
      body: "Polled comment",
      createdAt: new Date().toISOString(),
    });
    await act(async () => {
      vi.advanceTimersByTime(30000);
    });
    expect(await screen.findByText("Polled comment")).toBeTruthy();
    await user.keyboard("{Escape}");
    expect(clears).toHaveBeenCalledWith(pollId);
  });
  it("allows Viewers to comment but hides and rejects upload controls", async () => {
    db.session.role = "Viewer";
    const user = await show();
    expect(screen.queryByRole("button", { name: "Upload files" })).toBeNull();
    expect(screen.queryByLabelText("Choose attachments")).toBeNull();
    await user.type(screen.getByLabelText("Add a comment"), "Viewer comment");
    await user.click(screen.getByRole("button", { name: "Post comment" }));
    await waitFor(() =>
      expect(db.comments.at(-1)?.body).toBe("Viewer comment"),
    );
    fireEvent.drop(screen.getByRole("region", { name: "Attachments" }), {
      dataTransfer: {
        files: [new File(["%PDF-1.7"], "no.pdf", { type: "application/pdf" })],
      },
    });
    expect(
      writes.filter((item) => item.path.endsWith("/attachments")),
    ).toHaveLength(0);
  });
  it("refuses wrong and oversized files before sending", async () => {
    await show();
    fireEvent.change(screen.getByLabelText("Choose attachments"), {
      target: {
        files: [
          new File(["bad"], "bad.exe"),
          new File([new Uint8Array(10 * 1024 * 1024 + 1)], "huge.pdf", {
            type: "application/pdf",
          }),
        ],
      },
    });
    expect(
      await screen.findByText(
        "Choose an image, PDF, Office document or ZIP file.",
      ),
    ).toBeTruthy();
    expect(
      await screen.findByText("Choose a nonempty file up to 10 MB."),
    ).toBeTruthy();
    expect(
      writes.filter((item) => item.path.endsWith("/attachments")),
    ).toHaveLength(0);
  });
  it("uploads by file input and shows a PDF as a downloadable file", async () => {
    await show();
    fireEvent.change(screen.getByLabelText("Choose attachments"), {
      target: {
        files: [
          new File(["%PDF-1.7"], "uploaded.pdf", { type: "application/pdf" }),
        ],
      },
    });
    await waitFor(() =>
      expect(db.attachments.some((item) => item.name === "uploaded.pdf")).toBe(
        true,
      ),
    );
    expect(
      await screen.findByRole("button", { name: "Download uploaded.pdf" }),
    ).toBeTruthy();
  });
  it("uploads an image, defers its thumbnail until requested, and releases its URL on close", async () => {
    let downloads = 0;
    server.use(http.get("*/api/v1/attachments/:attachmentId/file", () => { downloads++; return undefined; }));
    const user = await show();
    const bytes = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
    fireEvent.drop(screen.getByRole("region", { name: "Attachments" }), {
      dataTransfer: {
        files: [new File([bytes], "image.png", { type: "image/png" })],
      },
    });
    const preview = await screen.findByRole("button", { name: "Load preview" });
    expect(downloads).toBe(0);
    await user.click(preview);
    expect(
      await screen.findByRole("img", { name: "Preview of image.png" }),
    ).toBeTruthy();
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:attachment-test"),
    );
  });
  it("marks a comment edited only when editedAt is present", async () => {
    await show();
    expect(discussion().queryByText("Edited")).toBeNull();
    db.comments[0].editedAt = new Date().toISOString();
    fireEvent.focus(window);
    expect(await discussion().findByText("Edited")).toBeTruthy();
  });
  it("renders comment markup as text instead of HTML", async () => {
    db.comments[0].body = "<img src=x onerror=alert(1)> @[Ali Hammoud](ali)";
    await show();
    const region = screen.getByRole("region", {
      name: "Comments and activity",
    });
    expect(region.querySelector("[onerror]")).toBeNull();
    expect(discussion().getByText("@Ali Hammoud").tagName).toBe("MARK");
  });
  it("shows upload progress and keeps a failed upload retryable", async () => {
    const delayed = gate();
    let fail = true;
    server.use(
      http.post("*/api/v1/tasks/:taskId/attachments", async () => {
        await delayed.wait;
        return fail
          ? HttpResponse.json(
              { error: { code: "FAIL", message: "Storage unavailable." } },
              { status: 500 },
            )
          : undefined;
      }),
    );
    const user = await show();
    fireEvent.change(screen.getByLabelText("Choose attachments"), {
      target: {
        files: [
          new File(["%PDF-1.7"], "retry.pdf", { type: "application/pdf" }),
        ],
      },
    });
    expect(await screen.findByText("Uploading 25%")).toBeTruthy();
    expect(
      (
        screen.getByRole("progressbar", {
          name: "Upload retry.pdf",
        }) as HTMLProgressElement
      ).value,
    ).toBe(25);
    delayed.release();
    expect(await screen.findByText("Storage unavailable.")).toBeTruthy();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Retry retry.pdf" }));
    expect(
      await screen.findByRole("button", { name: "Download retry.pdf" }),
    ).toBeTruthy();
  });
  it("does not reopen the picker while typing after a selected mention", async () => {
    const user = await show();
    await user.type(
      screen.getByLabelText("Add a comment"),
      "@may{Enter} please review",
    );
    expect(
      screen.queryByRole("listbox", { name: "Project members" }),
    ).toBeNull();
  });
});
