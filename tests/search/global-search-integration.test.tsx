// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { setupServer } from "msw/node";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  it,
  vi,
} from "vitest";
import App from "../../src/App";
import { resetDb } from "../../src/apis/mocks/db";
import { handlers } from "../../src/apis/mocks/handlers";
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
vi.mock('../../src/services/auth/authSession', () => ({
  useSession: () => ({ status: 'authenticated', user: { id: 'ali', name: 'Ali' } }),
  restoreSession: vi.fn().mockResolvedValue(undefined),
  logout: vi.fn().mockResolvedValue(undefined),
}));
const server = setupServer(...handlers);
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterAll(() => server.close());
beforeEach(() => {
  resetDb();
  sessionStorage.clear();
  window.history.replaceState({}, "", "/");
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
it("searches through the actual mock endpoint and opens the existing task panel", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(
    await screen.findByRole("button", { name: "Search projects and tasks" }),
  );
  await user.type(screen.getByRole("combobox"), "WEB-18");
  await user.click(
    await screen.findByRole("option", {
      name: /WEB-18.*Audit existing pages.*Website redesign/,
    }),
  );
  const task = await screen.findByRole("dialog", { name: "WEB-18" });
  expect(
    ((await within(task).findByLabelText("Title")) as HTMLInputElement).value,
  ).toBe("Audit existing pages");
  expect(window.location.pathname).toBe(
    "/projects/website-redesign/tasks/WEB-18",
  );
});
it("opens from a project header with Cmd+K and navigates to a project result", async () => {
  window.history.replaceState({}, "", "/projects/website-redesign/board");
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole("region", { name: "Project board" });
  expect(
    await screen.findByRole("button", { name: "Search projects and tasks" }),
  ).toBeTruthy();
  fireEvent.keyDown(window, { key: "k", metaKey: true });
  const input = screen.getByRole("combobox") as HTMLInputElement;
  await user.type(input, "website");
  expect(input.value).toBe("website");
  const projects = within(
    await screen.findByRole("group", { name: "Projects" }),
  );
  await user.click(projects.getByRole("option"));
  await waitFor(() =>
    expect(
      screen.queryByRole("dialog", { name: "Search projects and tasks" }),
    ).toBeNull(),
  );
  expect(window.location.pathname).toBe("/projects/website-redesign/board");
});

it("closes only the search palette when opened above an existing task panel", async () => {
  window.history.replaceState(
    {},
    "",
    "/projects/website-redesign/tasks/WEB-18",
  );
  const user = userEvent.setup();
  render(<App />);
  await screen.findByLabelText("Title");
  fireEvent.keyDown(window, { key: "k", ctrlKey: true });
  await screen.findByRole("combobox");
  await user.keyboard("{Escape}");
  await waitFor(() =>
    expect(
      screen.queryByRole("dialog", { name: "Search projects and tasks" }),
    ).toBeNull(),
  );
  expect(screen.getByRole("dialog", { name: "WEB-18" })).toBeTruthy();
  expect(window.location.pathname).toBe(
    "/projects/website-redesign/tasks/WEB-18",
  );
});
