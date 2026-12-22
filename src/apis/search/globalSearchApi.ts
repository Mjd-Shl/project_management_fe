import { api } from "..";
import { searchQuerySchema, searchResultsSchema } from "../../schemas/search/globalSearchSchema";
import type { SearchResults } from "../../types/search";

export async function searchWorkspace(
  query: string,
  signal: AbortSignal | undefined,
  workspaceId: string,
): Promise<SearchResults> {
  const response = await api.request(
    "/api/v1/workspaces/{workspaceId}/search",
    "get",
    {
      params: { workspaceId },
      query: { q: searchQuerySchema.parse(query) },
      signal,
    },
  );
  const parsed = searchResultsSchema.safeParse(response.data);
  if (!parsed.success)
    throw new Error("The search response is invalid. Try again.");
  return parsed.data;
}
export const searchUser = (signal?: AbortSignal) =>
  api
    .request("/api/v1/me", "get", { signal })
    .then((response) => response.data.id);
