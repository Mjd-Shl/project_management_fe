import type { SearchResults } from "../../api/search/globalSearchApi";

export type Choice =
  | { kind: "project"; value: SearchResults["projects"][number] }
  | { kind: "task"; value: SearchResults["tasks"][number] }
  | { kind: "recent"; term: string };

export type GlobalSearchProps = { workspaceId: string };
