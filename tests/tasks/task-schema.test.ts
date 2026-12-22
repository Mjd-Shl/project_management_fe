import { expect, it } from "vitest";
import { boardTaskMetadataSchema, taskInputSchema, taskPatchSchema } from "../../src/schemas/tasks/taskSchema";
import { labelNameSchema } from "../../src/schemas/tasks/labelSchema";

it("rejects duplicate labels, assignees and checklist IDs in task edits", () => {
  const item = { id: "1", text: "Plan", done: false };
  for (const patch of [
    { labels: ["bug", "bug"] },
    { assigneeIds: ["maya", "maya"] },
    { checklist: [item, { ...item, text: "Review" }] },
  ]) {
    expect(taskPatchSchema.safeParse(patch).success).toBe(false);
  }
});

it("keeps usable board metadata when a response contains malformed entries", () => {
  const item = { id: "1", text: "Plan", done: false };
  expect(boardTaskMetadataSchema.parse({
    labels: ["bug", 3],
    assigneeIds: [null, "maya"],
    checklist: [null, item, { ...item, done: 1 }],
    reference: 12,
    priority: "unknown",
    dueDate: "2025-02-30",
  })).toEqual({
    labels: ["bug"], assigneeIds: ["maya"], checklist: [item],
    reference: null, priority: "MEDIUM", dueDate: null,
  });
});

it.each([20_000, 20_001])("checks %i description characters on create and edit", (length) => {
  const description = "x".repeat(length);
  const input = { title: "Plan", columnId: "todo", assigneeId: null, dueDate: null, description };
  expect(taskInputSchema.safeParse(input).success).toBe(length === 20_000);
  expect(taskPatchSchema.safeParse({ description }).success).toBe(length === 20_000);
});

it("enforces checklist count and text limits independently", () => {
  const checklist = Array.from({ length: 100 }, (_, index) => ({
    id: String(index), text: "x".repeat(250), done: false,
  }));
  expect(taskPatchSchema.safeParse({ checklist }).success).toBe(true);
  const extra = { id: "extra", text: "item", done: false };
  expect(taskPatchSchema.safeParse({ checklist: [...checklist, extra] }).success).toBe(false);
  expect(taskPatchSchema.safeParse({ checklist: [{ ...extra, text: "x".repeat(251) }] }).success).toBe(false);
});

it("normalizes label whitespace and limits names to 32 characters", () => {
  expect(labelNameSchema.parse("  In   review ")).toBe("In review");
  expect(labelNameSchema.safeParse("x".repeat(32)).success).toBe(true);
  expect(labelNameSchema.safeParse("x".repeat(33)).success).toBe(false);
});
