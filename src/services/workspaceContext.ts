import { createContext, useContext } from 'react'
import type { Workspace } from '../types/apiTypes'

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

export const WorkspacesContext = createContext<WorkspacesState | null>(null)

export function useWorkspaces(): WorkspacesState {
  const state = useContext(WorkspacesContext)
  if (!state) throw new Error('useWorkspaces must be used inside <WorkspacesProvider>.')
  return state
}
