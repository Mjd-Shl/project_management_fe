import { createContext } from 'react';
import type { WorkspacesState } from "../../types/services/workspaces/workspaceContext";

export const WorkspacesContext = createContext<WorkspacesState | null>(null)
