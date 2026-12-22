import {
  recentSearchesSchema,
  RECENT_SEARCH_LIMIT,
  savedSearchSchema,
} from "../../schemas/search/globalSearchSchema";

const key = (workspaceId: string, userId: string) =>
  `taskline:search:${encodeURIComponent(workspaceId)}:${encodeURIComponent(userId)}`;

export function readRecentSearches(
  workspaceId: string,
  userId: string,
): string[] {
  try {
    const value: unknown = JSON.parse(
      sessionStorage.getItem(key(workspaceId, userId)) ?? "[]",
    );
    return recentSearchesSchema.parse(value);
  } catch {
    return [];
  }
}
export function rememberSearch(
  workspaceId: string,
  userId: string,
  term: string,
): string[] {
  const parsed = savedSearchSchema.safeParse(term);
  if (!parsed.success) return readRecentSearches(workspaceId, userId);
  const query = parsed.data;
  const next = [
    query,
    ...readRecentSearches(workspaceId, userId).filter(
      (item) => item.toLocaleLowerCase() !== query.toLocaleLowerCase(),
    ),
  ].slice(0, RECENT_SEARCH_LIMIT);
  try {
    sessionStorage.setItem(key(workspaceId, userId), JSON.stringify(next));
  } catch {
    /* Search remains usable when browser storage is unavailable. */
  }
  return next;
}
export function clearRecentSearches(workspaceId: string, userId: string) {
  try {
    sessionStorage.removeItem(key(workspaceId, userId));
  } catch {
    /* Storage is optional. */
  }
}
