import { z } from "zod";
import type { BoardColumn } from "../../types/board";
import { allUnique } from "../common/collections";

export const COLUMN_NAME_MAX_LENGTH = 60;

export const columnSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a column name.")
    .max(COLUMN_NAME_MAX_LENGTH, `Use ${COLUMN_NAME_MAX_LENGTH} characters or fewer.`),
});

export const columnInputSchema = columnSchema.extend({
  position: z.number().int().nonnegative(),
  isDone: z.boolean().default(false),
});

export const columnOrderSchema = z.object({ columnIds: z.array(z.string()).min(1) });

export function hasProjectColumn(
  columns: readonly BoardColumn[],
  projectId: string,
  columnId: string,
) {
  return columns.some((column) => column.id === columnId && column.projectId === projectId);
}

export function isValidColumnOrder(
  columns: readonly BoardColumn[],
  projectId: string,
  columnIds: readonly string[],
) {
  if (!columnIds.length || columnIds.length !== columns.length || !allUnique(columnIds))
    return false;
  return columnIds.every((id) => hasProjectColumn(columns, projectId, id));
}
