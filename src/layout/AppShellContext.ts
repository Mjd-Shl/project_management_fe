import { createContext } from 'react'
import type { UpdateNavigationProjects } from '../types/projects'

export const AppShellContext = createContext(false)

export const AppShellProjectsContext = createContext<UpdateNavigationProjects | null>(null)
