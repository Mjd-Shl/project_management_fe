import { z } from "zod";

export const SEARCH_QUERY_MAX_LENGTH = 100;
export const RECENT_SEARCH_LIMIT = 5;

export function normalizeSearchQuery(query: string): string {
  return query.trim();
}

export const searchQuerySchema = z.string()
  .transform(normalizeSearchQuery)
  .pipe(z.string().min(1).max(SEARCH_QUERY_MAX_LENGTH));

export const savedSearchSchema = z.string()
  .transform(value => normalizeSearchQuery(value).slice(0, SEARCH_QUERY_MAX_LENGTH))
  .pipe(z.string().min(1));

export const recentSearchesSchema = z.array(z.unknown()).transform(items =>
  items.filter((item): item is string =>
    typeof item === "string" && item.length <= SEARCH_QUERY_MAX_LENGTH &&
    searchQuerySchema.safeParse(item).success,
  ).slice(0, RECENT_SEARCH_LIMIT),
).catch([]);

export const searchResultsSchema = z.object({
  projects: z.array(
    z.object({ id: z.string(), name: z.string(), key: z.string() }),
  ),
  tasks: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      reference: z.string(),
      projectId: z.string(),
      projectName: z.string(),
    }),
  ),
});
