import { z } from "zod";
import { allUnique } from "../common/collections";

export const CHECKLIST_MAX_ITEMS = 100;
export const CHECKLIST_TEXT_MAX_LENGTH = 250;

export const checklistTextSchema = z.string().trim()
  .min(1, "Enter a checklist item.")
  .max(CHECKLIST_TEXT_MAX_LENGTH, `Use ${CHECKLIST_TEXT_MAX_LENGTH} characters or fewer.`);

export const checklistFormSchema = z.object({ text: checklistTextSchema });

export const checklistSchema = z.array(
  checklistFormSchema.extend({
    id: z.string().min(1),
    done: z.boolean(),
  }),
).max(CHECKLIST_MAX_ITEMS).refine(
  items => allUnique(items.map(item => item.id)),
  "Checklist item IDs must be unique.",
);
