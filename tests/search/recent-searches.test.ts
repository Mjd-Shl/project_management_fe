// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";
import {
  clearRecentSearches,
  readRecentSearches,
  rememberSearch,
} from "../../src/services/search/recentSearches";
beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});
it("keeps five recent unique searches in session storage, most recent first", () => {
  for (const term of ["one", "two", "three", "four", "five", "six", "  TWO  "])
    rememberSearch("workspace", "ali", term);
  expect(readRecentSearches("workspace", "ali")).toEqual([
    "TWO",
    "six",
    "five",
    "four",
    "three",
  ]);
  expect(localStorage.length).toBe(0);
});
it("trims before truncating saved queries and skips invalid stored entries", () => {
  const maximum = "x".repeat(100);
  expect(rememberSearch("one", "ali", `  ${maximum}y  `)).toEqual([maximum]);
  sessionStorage.setItem(
    "taskline:search:one:ali",
    JSON.stringify([null, "  ", maximum + "y", maximum]),
  );
  expect(readRecentSearches("one", "ali")).toEqual([maximum]);
});
it("isolates searches between users and workspaces and clears only the selected history", () => {
  rememberSearch("one", "ali", "private query");
  rememberSearch("one", "maya", "different query");
  expect(readRecentSearches("two", "ali")).toEqual([]);
  clearRecentSearches("one", "ali");
  expect(readRecentSearches("one", "ali")).toEqual([]);
  expect(readRecentSearches("one", "maya")).toEqual(["different query"]);
});
it("handles corrupt or unavailable storage without breaking search", () => {
  sessionStorage.setItem("taskline:search:one:ali", "{broken");
  expect(readRecentSearches("one", "ali")).toEqual([]);
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("Blocked");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("Blocked");
  });
  expect(() => rememberSearch("one", "ali", "WEB-18")).not.toThrow();
});
