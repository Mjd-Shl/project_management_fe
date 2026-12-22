import { z } from "zod";

export const LABEL_NAME_MAX_LENGTH = 32;

export function normalizeLabelName(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export const labelNameSchema = z.string().trim()
  .min(1, "Enter a label name.")
  .max(LABEL_NAME_MAX_LENGTH, `Use ${LABEL_NAME_MAX_LENGTH} characters or fewer.`)
  .transform(normalizeLabelName);

export const labelInputSchema = z.strictObject({ name: labelNameSchema });
