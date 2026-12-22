import { z } from "zod";
import { TASK_PRIORITIES } from "../../types/tasks";
import { allUnique } from "../common/collections";
import { checklistSchema } from "./checklistSchema";

export const taskPrioritySchema = z.enum(TASK_PRIORITIES);

export const TASK_DESCRIPTION_MAX_LENGTH = 20_000;
export const TASK_TITLE_MAX_LENGTH = 250;

export const taskTitleSchema = z
  .string()
  .trim()
  .min(1, "Enter a task title.")
  .max(TASK_TITLE_MAX_LENGTH, `Use ${TASK_TITLE_MAX_LENGTH} characters or fewer.`);

export const titleEditSchema = z.object({ title: taskTitleSchema });

const descriptionSchema = z.string().max(
  TASK_DESCRIPTION_MAX_LENGTH,
  `Use ${TASK_DESCRIPTION_MAX_LENGTH.toLocaleString("en-US")} characters or fewer.`,
);
export const descriptionEditSchema = z.object({ description: descriptionSchema });

const dueDateSchema = z.iso.date();
export const validBoardDate = (date: unknown): date is string =>
  dueDateSchema.safeParse(date).success;

// Read older cards tolerantly without applying edit-time limits to stored data.
const boardStrings = z.array(z.unknown()).transform(items =>
  items.filter((item): item is string => typeof item === "string"),
);
const storedChecklistItem = z.looseObject({
  id: z.string(),
  text: z.string(),
  done: z.boolean(),
});
export const boardTaskMetadataSchema = z.object({
  reference: z.string().nullable().catch(null),
  dueDate: dueDateSchema.nullable().catch(null),
  priority: taskPrioritySchema.catch("MEDIUM"),
  labels: boardStrings.catch([]),
  assigneeIds: boardStrings.nullable().catch(null),
  checklist: z.array(z.unknown()).transform(items =>
    items.flatMap(item => {
      const parsed = storedChecklistItem.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    }),
  ).catch([]),
});

export function completedDate(value: string | null) {
  if (!value || !Number.isFinite(Date.parse(value))) return null;
  const date = value.slice(0, 10);
  return validBoardDate(date) ? date : null;
}

export const taskInputSchema = z.object({
  title: taskTitleSchema,
  description: descriptionSchema,
  columnId: z.string(),
  assigneeId: z.string().nullable(),
  dueDate: dueDateSchema.nullable(),
});

export const taskPatchSchema = taskInputSchema.extend({
  priority: taskPrioritySchema,
  labels: z.array(z.string()).max(100).refine(allUnique, "Choose labels from this workspace."),
  assigneeIds: z.array(z.string()).max(100).refine(allUnique, "Choose assignees from this project."),
  checklist: checklistSchema,
}).partial().strict().refine(
  (value) => Object.keys(value).length > 0,
  "Submit a field to update.",
);

export const taskMoveSchema = z.object({
  columnId: z.string(),
  beforeId: z.string().nullable().optional(),
  afterId: z.string().nullable().optional(),
});
