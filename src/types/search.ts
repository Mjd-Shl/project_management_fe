import type { components } from "./api/schema";

export type SearchResults = components["schemas"]["SearchResults"];

export type SearchHistoryState = {
  cycle: number;
  userId: string;
  terms: string[];
};

export type Choice =
  | { kind: "project"; value: SearchResults["projects"][number] }
  | { kind: "task"; value: SearchResults["tasks"][number] }
  | { kind: "recent"; term: string };

export type GlobalSearchProps = { workspaceId: string };
