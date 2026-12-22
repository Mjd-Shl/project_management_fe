import { z } from "zod";

export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  perPage: z.coerce.number().int().positive().max(100).default(20),
});

export const booleanQuerySchema = z.enum(["true", "false"]).transform((value) => value === "true");
