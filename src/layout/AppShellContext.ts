import { createContext } from 'react'
import type { Project } from '../types/apiTypes'

export const AppShellContext = createContext(false)

export const AppShellProjectsContext = createContext<
  ((workspaceId: string, projects: Project[]) => void) | null
>(null)
