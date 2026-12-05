// @vitest-environment jsdom
import { BrowserRouter } from "react-router-dom";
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
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { handlers } from "../src/apis/mocks/handlers";
import { db, resetDb } from "../src/apis/mocks/db";
import App from "../src/App";

vi.mock("../src/services/authSession", () => ({
  useSession: () => ({
    status: "authenticated",
    user: { id: "ali", name: "Ali" },
  }),
  restoreSession: vi.fn(),
  logout: vi.fn(),
  login: vi.fn(),
  signup: vi.fn(),
  publicAuthRequest: vi.fn(),
}));
vi.mock("../src/apis", async () => {
  const { createApiClient } = await import("../src/apis/client");
  return {
    api: createApiClient({
      baseUrl: "http://localhost",
      fetch: (input, init) => globalThis.fetch(input, init),
    }),
    workspaceId: "atlas-studio",
  };
});
const server = setupServer(...handlers);
let requests: { method: string; path: string; body: unknown }[] = [];
const rect = (x: number, y: number, width: number, height: number) => ({
  x,
  y,
  left: x,
  top: y,
  right: x + width,
  bottom: y + height,
  width,
  height,
  toJSON() {},
});
beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
  server.events.on("request:start", async ({ request }) => {
    if (request.method !== "GET")
      requests.push({
        method: request.method,
        path: new URL(request.url).pathname,
        body: await request.clone().json(),
      });
  });
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
});
beforeEach(() => {
  resetDb();
  requests = [];
  window.history.replaceState({}, "", "/projects/website-redesign/board");
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const column = this.closest("section[aria-label]");
      const index = column
        ? Array.from(
            column.parentElement!.querySelectorAll(":scope > section"),
          ).indexOf(column)
        : -1;
      if (index >= 0) {
        const article = this.matches("article")
          ? this
          : this.querySelector<HTMLElement>(":scope > article");
        if (article) {
          const articles = Array.from(column!.querySelectorAll("article"));
          return rect(
            index * 300 + 8,
            50 + articles.indexOf(article) * 150,
            256,
            140,
          );
        }
        return rect(index * 300, 0, 272, 650);
      }
      if (this.style.width && this.style.height)
        return rect(
          Number.parseFloat(this.style.left) || 0,
          Number.parseFloat(this.style.top) || 0,
          Number.parseFloat(this.style.width),
          Number.parseFloat(this.style.height),
        );
      return rect(0, 0, 900, 700);
    },
  );
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());
async function show() {
  const result = render(
    <BrowserRouter>
      <App />
    </BrowserRouter>,
  );
  await screen.findByRole("region", { name: "Project board" });
  return result;
}
const cards = (column: string) =>
  within(screen.getByRole("region", { name: column }))
    .getAllByRole("article")
    .map((card) => card.getAttribute("aria-label")?.split(":")[0]);
async function keyDrag(handle: string, codes: string[]) {
  const button = screen.getByRole("button", { name: handle });
  button.focus();
  fireEvent.keyDown(button, { code: "Space" });
  await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
  for (const code of codes) {
    fireEvent.keyDown(document, { code });
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
  }
}

describe("dnd-kit sensors and saving", () => {
  it("moves a card within its column with Space and arrow keys and retains order after remount", async () => {
    const result = await show();
    await keyDrag("Drag WEB-18", ["ArrowDown", "Space"]);
    await waitFor(() =>
      expect(cards("Backlog")).toEqual(["WEB-19", "WEB-18", "WEB-20"]),
    );
    await waitFor(() =>
      expect(requests).toContainEqual({
        method: "POST",
        path: "/api/v1/tasks/task-1/move",
        body: { columnId: "column-0", beforeId: "task-3", afterId: "task-2" },
      }),
    );
    result.unmount();
    await show();
    expect(cards("Backlog")).toEqual(["WEB-19", "WEB-18", "WEB-20"]);
  });
  it("moves a card across columns with the keyboard", async () => {
    await show();
    await keyDrag("Drag WEB-18", ["ArrowRight", "Space"]);
    await waitFor(() => expect(cards("In progress")[0]).toBe("WEB-18"));
    await waitFor(() =>
      expect(db.tasks.find((task) => task.id === "task-1")?.columnId).toBe(
        "column-1",
      ),
    );
    await waitFor(() =>
      expect(document.activeElement?.getAttribute("aria-label")).toBe(
        "Drag WEB-18",
      ),
    );
  });
  it("reorders columns with keyboard input and saves through PATCH", async () => {
    await show();
    await keyDrag("Drag Backlog column", ["ArrowRight", "Space"]);
    await waitFor(() =>
      expect(
        screen
          .getByTestId("board-scroll")
          .querySelector("section")
          ?.getAttribute("aria-label"),
      ).toBe("In progress"),
    );
    await waitFor(() =>
      expect(requests).toContainEqual({
        method: "PATCH",
        path: "/api/v1/projects/website-redesign/columns/order",
        body: { columnIds: ["column-1", "column-0", "column-2", "column-3"] },
      }),
    );
  });
  it("cancels without saving and preserves the placeholder height on lift", async () => {
    await show();
    const card = screen.getByRole("article", { name: /WEB-18:/ });
    const parent = card.parentElement!;
    const initial = parent.getBoundingClientRect();
    await keyDrag("Drag WEB-18", []);
    expect(parent.style.opacity).toBe("0");
    expect(parent.getBoundingClientRect().height).toBe(initial.height);
    fireEvent.keyDown(document, { code: "Escape" });
    await waitFor(() => expect(parent.style.opacity).toBe(""));
    expect(requests).toHaveLength(0);
  });
  it("rolls a failed task save back to its exact original order and shows a toast", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.post("*/api/v1/tasks/:taskId/move", async () => {
        await gate;
        return HttpResponse.json(
          { error: { code: "FAIL", message: "Move could not be saved." } },
          { status: 500 },
        );
      }),
    );
    await show();
    await keyDrag("Drag WEB-18", ["ArrowDown", "Space"]);
    await waitFor(() =>
      expect(cards("Backlog")).toEqual(["WEB-19", "WEB-18", "WEB-20"]),
    );
    release();
    await waitFor(() =>
      expect(cards("Backlog")).toEqual(["WEB-18", "WEB-19", "WEB-20"]),
    );
    expect(await screen.findByText("Move could not be saved.")).toBeTruthy();
  });
  it("rolls failed column saving back and shows a toast", async () => {
    server.use(
      http.patch("*/api/v1/projects/:projectId/columns/order", () =>
        HttpResponse.json(
          { error: { code: "FAIL", message: "Column order failed." } },
          { status: 500 },
        ),
      ),
    );
    await show();
    await keyDrag("Drag Backlog column", ["ArrowRight", "Space"]);
    expect(await screen.findByText("Column order failed.")).toBeTruthy();
    expect(
      screen
        .getByTestId("board-scroll")
        .querySelector("section")
        ?.getAttribute("aria-label"),
    ).toBe("Backlog");
  });
  it("moves a card with mouse input", async () => {
    await show();
    const button = screen.getByRole("button", { name: "Drag WEB-18" });
    fireEvent.mouseDown(button, { button: 0, clientX: 20, clientY: 70 });
    fireEvent.mouseMove(document, { clientX: 30, clientY: 70 });
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
    fireEvent.mouseMove(document, { clientX: 330, clientY: 70 });
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
    fireEvent.mouseUp(document);
    await waitFor(() => expect(cards("In progress")[0]).toBe("WEB-18"));
    await waitFor(() =>
      expect(db.tasks.find((task) => task.id === "task-1")?.columnId).toBe(
        "column-1",
      ),
    );
  });
  it("moves a card with a held touch gesture", async () => {
    await show();
    const button = screen.getByRole("button", { name: "Drag WEB-18" });
    const touch = (x: number) => ({
      identifier: 1,
      target: button,
      clientX: x,
      clientY: 70,
      pageX: x,
      pageY: 70,
      screenX: x,
      screenY: 70,
    });
    fireEvent.touchStart(button, {
      touches: [touch(20)],
      changedTouches: [touch(20)],
    });
    await act(() => new Promise((resolve) => setTimeout(resolve, 210)));
    fireEvent.touchMove(button, {
      touches: [touch(330)],
      changedTouches: [touch(330)],
    });
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
    fireEvent.touchEnd(button, { touches: [], changedTouches: [touch(330)] });
    await waitFor(() => expect(cards("In progress")[0]).toBe("WEB-18"));
  });
  it("moves into an empty column and returns left using keyboard input", async () => {
    db.tasks = db.tasks.filter((task) => task.columnId !== "column-1");
    await show();
    await keyDrag("Drag WEB-18", ["ArrowRight", "Space"]);
    await waitFor(() => expect(cards("In progress")).toEqual(["WEB-18"]));
    await waitFor(() =>
      expect(db.tasks.find((task) => task.id === "task-1")?.columnId).toBe(
        "column-1",
      ),
    );
    await keyDrag("Drag WEB-18", ["ArrowLeft", "Space"]);
    await waitFor(() => expect(cards("Backlog")[0]).toBe("WEB-18"));
  });
  it("dropping outside the board cancels without saving", async () => {
    await show();
    const button = screen.getByRole("button", { name: "Drag WEB-18" });
    fireEvent.mouseDown(button, { button: 0, clientX: 20, clientY: 70 });
    fireEvent.mouseMove(document, { clientX: 30, clientY: 70 });
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
    fireEvent.mouseMove(document, { clientX: -500, clientY: -500 });
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
    fireEvent.mouseUp(document);
    await waitFor(() =>
      expect(cards("Backlog")).toEqual(["WEB-18", "WEB-19", "WEB-20"]),
    );
    expect(requests).toHaveLength(0);
  });
  it("scrolls only the board when a drag reaches its edge", async () => {
    await show();
    const board = screen.getByTestId("board-scroll");
    board.style.overflow = "auto";
    Object.defineProperties(board, {
      clientWidth: { value: 900 },
      scrollWidth: { value: 1600 },
      clientHeight: { value: 700 },
      scrollHeight: { value: 700 },
    });
    const scroll = vi.fn((x: number, y: number) => {
      board.scrollLeft += x;
      board.scrollTop += y;
    });
    Object.defineProperty(board, "scrollBy", { value: scroll });
    const button = screen.getByRole("button", { name: "Drag WEB-18" });
    fireEvent.mouseDown(button, { button: 0, clientX: 20, clientY: 70 });
    fireEvent.mouseMove(document, { clientX: 30, clientY: 70 });
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
    fireEvent.mouseMove(document, { clientX: 890, clientY: 70 });
    await waitFor(() => expect(board.scrollLeft).toBeGreaterThan(0));
    fireEvent.keyDown(document, { code: "Escape" });
    expect(document.documentElement.scrollLeft).toBe(0);
    expect(requests).toHaveLength(0);
  });
  it("shows no drag handles for Viewers", async () => {
    db.session.role = "Viewer";
    await show();
    expect(screen.queryByRole("button", { name: /^Drag / })).toBeNull();
    expect(
      screen
        .getAllByRole("article")
        .every((card) => !card.hasAttribute("draggable")),
    ).toBe(true);
    expect(requests).toHaveLength(0);
  });
});
