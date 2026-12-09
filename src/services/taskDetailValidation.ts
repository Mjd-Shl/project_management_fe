import { z } from "zod";
export const titleEditSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter a task title.")
    .max(250, "Use 250 characters or fewer."),
});
export const descriptionEditSchema = z.object({
  description: z.string().max(20000, "Use 20,000 characters or fewer."),
});
export const checklistTextSchema = z
  .string()
  .trim()
  .min(1, "Enter a checklist item.")
  .max(250, "Use 250 characters or fewer.");
export const labelNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a label name.")
  .max(32, "Use 32 characters or fewer.")
  .transform((value) => value.replace(/\s+/g, " "));
