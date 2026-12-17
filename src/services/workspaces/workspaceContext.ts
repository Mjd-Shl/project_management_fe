import { createContext } from 'react';
import type { WorkspacesState } from "../../types/workspaces";

export const WorkspacesContext = createContext<WorkspacesState | null>(null)
