const limit = 5;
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
    return Array.isArray(value)
      ? value
          .filter(
            (item): item is string =>
              typeof item === "string" && !!item.trim() && item.length <= 100,
          )
          .slice(0, limit)
      : [];
  } catch {
    return [];
  }
}
export function rememberSearch(
  workspaceId: string,
  userId: string,
  term: string,
): string[] {
  const query = term.trim().slice(0, 100);
  if (!query) return readRecentSearches(workspaceId, userId);
  const next = [
    query,
    ...readRecentSearches(workspaceId, userId).filter(
      (item) => item.toLocaleLowerCase() !== query.toLocaleLowerCase(),
    ),
  ].slice(0, limit);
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
