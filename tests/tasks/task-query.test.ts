import { describe, expect, it } from "vitest";
import { taskReturnPath, validMonth } from "../../src/schemas/tasks/taskQuerySchema";
import { readTaskTableQuery } from "../../src/services/tasks/taskTable";

describe("task query validation", () => {
  it("keeps the first filter value and falls back for invalid options", () => {
    const params = new URLSearchParams("q=first&q=second&due=tomorrow&priority=unknown&sort=x&order=x");
    expect(readTaskTableQuery(params)).toEqual({
      assignee: "", label: "", priority: "", due: "", q: "first", sort: "title", order: "asc",
    });
  });

  it.each(["overdue", "this-week", "no-date"])("accepts the %s filter", due => {
    expect(readTaskTableQuery(new URLSearchParams({ due })).due).toBe(due);
  });

  it("accepts only a four-digit year and a two-digit month in range", () => {
    expect(["2026-01", "2026-12"].every(validMonth)).toBe(true);
    expect([null, "2026-00", "2026-13", "2026-1", "26-01"].some(validMonth)).toBe(false);
  });

  it("preserves filters and anchors on allowed return paths", () => {
    for (const path of ["/projects/p/calendar?month=2026-01", "/projects/p/tasks#row", "/w/w"]) {
      expect(taskReturnPath(path, "p", "w")).toBe(path);
    }
  });

  it("falls back to the board for unrelated destinations", () => {
    for (const path of [null, "/projects/other/tasks", "/projects/p/tasks/1", "/w/other", "//example.com"]) {
      expect(taskReturnPath(path, "p", "w")).toBe("/projects/p/board");
    }
  });
});
