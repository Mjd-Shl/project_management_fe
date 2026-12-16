// @vitest-environment jsdom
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
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import GlobalSearch from "../../src/components/search/GlobalSearch";
import GlobalSearchTrigger from "../../src/components/search/GlobalSearchTrigger";
import {
  readRecentSearches,
  rememberSearch,
} from "../../src/services/search/recentSearches";
const api = vi.hoisted(() => ({ search: vi.fn(), user: vi.fn() }));
vi.mock("../../src/apis/search/globalSearchApi", () => ({
  searchWorkspace: api.search,
  searchUser: api.user,
}));
const found = {
  projects: [{ id: "project-1", name: "Website redesign", key: "WEB" }],
  tasks: [
    {
      id: "task-1",
      title: "Fix login",
      reference: "WEB-12",
      projectId: "project-1",
      projectName: "Website redesign",
    },
  ],
};
function Destination() {
  const location = useLocation();
  return <p data-testid="destination">{location.pathname}</p>;
}
function show() {
  const rendered = render(
    <MemoryRouter>
      <GlobalSearch workspaceId="atlas-studio" />
      <GlobalSearchTrigger />
      <Routes>
        <Route path="*" element={<Destination />} />
      </Routes>
    </MemoryRouter>,
  );
  return { ...rendered, user: userEvent.setup() };
}
async function open() {
  await userEvent.click(
    screen.getByRole("button", { name: "Search projects and tasks" }),
  );
  return screen.getByRole("combobox", { name: "Search query" });
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  api.search.mockReset().mockResolvedValue(found);
  api.user.mockReset().mockResolvedValue("ali");
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);
it.each(["ctrlKey", "metaKey"])(
  "opens with %s+K, focuses the input, and closes with Escape",
  async (modifier) => {
    const { user } = show();
    fireEvent.keyDown(window, { key: "k", [modifier]: true });
    const input = await screen.findByRole("combobox", { name: "Search query" });
    expect(document.activeElement).toBe(input);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  },
);
it("groups results and shows a project name for every task", async () => {
  const { user } = show();
  const input = await open();
  await user.type(input, "WEB-12");
  expect(screen.getByRole("status").textContent).toBe("Searching\u2026");
  const tasks = within(await screen.findByRole("group", { name: "Tasks" }));
  expect(tasks.getByRole("option").textContent).toContain("Website redesign");
  expect(tasks.getByRole("option").textContent).toContain("WEB-12");
  expect(screen.getByRole("group", { name: "Projects" })).toBeTruthy();
});
it("moves selection with arrow keys and opens a task with Enter", async () => {
  const { user } = show();
  const input = await open();
  await user.type(input, "WEB-12");
  const options = await screen.findAllByRole("option");
  expect(options[0].getAttribute("aria-selected")).toBe("true");
  await user.keyboard("{ArrowDown}");
  expect(input.getAttribute("aria-activedescendant")).toBe(options[1].id);
  expect(document.activeElement).toBe(input);
  await user.keyboard("{Enter}");
  expect(screen.getByTestId("destination").textContent).toBe(
    "/projects/project-1/tasks/WEB-12",
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  await waitFor(() =>
    expect(readRecentSearches("atlas-studio", "ali")).toEqual(["WEB-12"]),
  );
});
it("wraps ArrowUp and ArrowDown and supports clicking a project", async () => {
  const { user } = show();
  const input = await open();
  await user.type(input, "WEB");
  const options = await screen.findAllByRole("option");
  await user.keyboard("{ArrowUp}");
  expect(options[1].getAttribute("aria-selected")).toBe("true");
  await user.keyboard("{ArrowDown}");
  expect(options[0].getAttribute("aria-selected")).toBe("true");
  await user.click(options[0]);
  expect(screen.getByTestId("destination").textContent).toBe(
    "/projects/project-1/board",
  );
});
it("restores recent searches after remount and reuses one when selected", async () => {
  const first = show();
  const input = await open();
  await first.user.type(input, "WEB-12");
  await screen.findAllByRole("option");
  await first.user.keyboard("{ArrowDown}{Enter}");
  await waitFor(() =>
    expect(readRecentSearches("atlas-studio", "ali")).toEqual(["WEB-12"]),
  );
  first.unmount();
  const next = show();
  await open();
  const recents = within(
    await screen.findByRole("group", { name: "Recent searches" }),
  );
  await next.user.click(recents.getByRole("option", { name: "WEB-12" }));
  expect((screen.getByRole("combobox") as HTMLInputElement).value).toBe(
    "WEB-12",
  );
  expect(screen.getByRole("status").textContent).toBe("Searching\u2026");
  await screen.findByRole("group", { name: "Tasks" });
  expect(localStorage.length).toBe(0);
});
it("clears recent searches and does not expose another user's history", async () => {
  rememberSearch("atlas-studio", "ali", "Ali's query");
  rememberSearch("atlas-studio", "maya", "Maya's query");
  api.user.mockResolvedValue("maya");
  const { user } = show();
  await open();
  await screen.findByRole("group", { name: "Recent searches" });
  expect(screen.queryByRole("option", { name: "Ali's query" })).toBeNull();
  await user.click(
    screen.getByRole("button", { name: "Clear recent searches" }),
  );
  expect(readRecentSearches("atlas-studio", "maya")).toEqual([]);
  expect(readRecentSearches("atlas-studio", "ali")).toEqual(["Ali's query"]);
});
it("remembers a committed search even when identity resolves after navigation", async () => {
  const identity = deferred<string>();
  api.user.mockReturnValue(identity.promise);
  const { user } = show();
  const input = await open();
  await user.type(input, "WEB-12");
  await screen.findAllByRole("option");
  await user.keyboard("{ArrowDown}{Enter}");
  expect(screen.queryByRole("dialog")).toBeNull();
  await act(async () => identity.resolve("ali"));
  expect(readRecentSearches("atlas-studio", "ali")).toEqual(["WEB-12"]);
});
it("shows failures and retries the current query", async () => {
  api.search.mockRejectedValueOnce(new Error("Search is offline."));
  const { user } = show();
  await user.type(await open(), "WEB");
  expect(await screen.findByRole("alert")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Retry search" }));
  expect(screen.getByRole("status").textContent).toBe("Searching\u2026");
  await screen.findAllByRole("option");
  expect(api.search).toHaveBeenCalledTimes(2);
});
it("shows empty results and can remember an unsuccessful committed query", async () => {
  api.search.mockResolvedValue({ projects: [], tasks: [] });
  const { user } = show();
  await user.type(await open(), "nothing");
  await screen.findByText('No results for "nothing".');
  await user.keyboard("{ArrowDown}{Enter}");
  await waitFor(() =>
    expect(readRecentSearches("atlas-studio", "ali")).toEqual(["nothing"]),
  );
});
it("does not reopen or navigate when a response arrives after Escape", async () => {
  const response = deferred<typeof found>();
  api.search.mockReturnValue(response.promise);
  const { user } = show();
  await user.type(await open(), "WEB");
  await waitFor(() => expect(api.search).toHaveBeenCalledTimes(1));
  const signal = api.search.mock.calls[0][1] as AbortSignal;
  await user.keyboard("{Escape}");
  expect(signal.aborted).toBe(true);
  await act(async () => response.resolve(found));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByTestId("destination").textContent).toBe("/");
});
it("clears the current account's recent searches on signout", async () => {
  rememberSearch("atlas-studio", "ali", "private query");
  show();
  await open();
  await screen.findByRole("group", { name: "Recent searches" });
  fireEvent(window, new Event("auth:signout"));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(readRecentSearches("atlas-studio", "ali")).toEqual([]);
});

it("restores focus to the clicked search trigger after Escape", async () => {
  const { user } = show();
  const trigger = screen.getByRole("button", {
    name: "Search projects and tasks",
  });
  await user.click(trigger);
  await screen.findByRole("combobox");
  await user.keyboard("{Escape}");
  await waitFor(() => expect(document.activeElement).toBe(trigger));
});

it("keeps a committed query if the palette reopens before its identity request finishes", async () => {
  const identity = deferred<string>();
  api.user.mockReturnValueOnce(identity.promise).mockResolvedValueOnce("ali");
  const { user } = show();
  await user.type(await open(), "WEB-12");
  await screen.findAllByRole("option");
  await user.keyboard("{ArrowDown}{Enter}");
  await open();
  await act(async () => identity.resolve("ali"));
  expect(readRecentSearches("atlas-studio", "ali")).toEqual(["WEB-12"]);
});

it("does not replace another account's visible history with a late identity response", async () => {
  const identity = deferred<string>();
  api.user.mockReturnValueOnce(identity.promise).mockResolvedValueOnce("maya");
  rememberSearch("atlas-studio", "maya", "Maya's query");
  const { user } = show();
  await user.type(await open(), "WEB-12");
  await screen.findAllByRole("option");
  await user.keyboard("{ArrowDown}{Enter}");
  await open();
  await screen.findByRole("option", { name: "Maya's query" });
  await act(async () => identity.resolve("ali"));
  expect(screen.queryByRole("option", { name: "WEB-12" })).toBeNull();
  expect(screen.getByRole("option", { name: "Maya's query" })).toBeTruthy();
  expect(readRecentSearches("atlas-studio", "ali")).toEqual(["WEB-12"]);
});

it("does not let a delayed history write repopulate explicitly cleared searches", async () => {
  const identity = deferred<string>();
  api.user.mockReturnValueOnce(identity.promise).mockResolvedValueOnce("ali");
  rememberSearch("atlas-studio", "ali", "old query");
  const { user } = show();
  await user.type(await open(), "WEB-12");
  await screen.findAllByRole("option");
  await user.keyboard("{ArrowDown}{Enter}");
  await open();
  await user.click(
    await screen.findByRole("button", { name: "Clear recent searches" }),
  );
  await act(async () => identity.resolve("ali"));
  expect(readRecentSearches("atlas-studio", "ali")).toEqual([]);
});
