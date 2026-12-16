import type { Workspace } from "../../api/apiTypes";

export interface WorkspacesState {
  /** Every workspace the signed-in user belongs to. */
  workspaces: Workspace[]
  /** True while the list is being (re)fetched. */
  loading: boolean
  /** True once the list has been fetched successfully at least once. */
  loaded: boolean
  /** A human-readable message when the last fetch failed, otherwise "". */
  error: string
  /** Refetch the list, e.g. after creating, renaming or deleting one. */
  reload: () => Promise<void>
}
