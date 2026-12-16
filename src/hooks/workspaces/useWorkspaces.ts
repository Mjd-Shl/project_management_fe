import { useContext } from 'react';
import { WorkspacesContext } from '../../services/workspaces/workspaceContext';
import type { WorkspacesState } from "../../types/services/workspaces/workspaceContext";

export function useWorkspaces(): WorkspacesState {
  const state = useContext(WorkspacesContext)
  if (!state) throw new Error('useWorkspaces must be used inside <WorkspacesProvider>.')
  return state
}
