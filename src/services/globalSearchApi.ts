import { z } from "zod";
import { api } from "../apis";
import type { components } from "../apis/schema";

export const searchQuerySchema = z.string().trim().min(1).max(100);
export type SearchResults = components["schemas"]["SearchResults"];
const resultsSchema = z.object({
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
  const parsed = resultsSchema.safeParse(response.data);
  if (!parsed.success)
    throw new Error("The search response is invalid. Try again.");
  return parsed.data;
}
export const searchUser = (signal?: AbortSignal) =>
  api
    .request("/api/v1/me", "get", { signal })
    .then((response) => response.data.id);
