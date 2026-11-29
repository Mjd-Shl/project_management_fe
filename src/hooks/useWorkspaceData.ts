import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchProjects, fetchWorkspaceMembers } from '../services/projectsApi'
import type { Project, WorkspaceMember, WorkspacePermissions } from '../types'

const emptyPermissions: WorkspacePermissions = { canCreate: false, canEdit: false, canArchive: false, canViewArchived: false }
const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.'

export function useWorkspaceData() {
  const [projects, setProjects] = useState<Project[]>([])
  const [members, setMembers] = useState<WorkspaceMember[]>([])
  const [permissions, setPermissions] = useState(emptyPermissions)
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [reloadToken, setReloadToken] = useState(0)
  const requestId = useRef(0)

  const loadWorkspace = useCallback(() => setReloadToken((token) => token + 1), [])

  useEffect(() => {
    const controller = new AbortController()
    const currentRequest = ++requestId.current
    setLoading(true)
    setPageError('')
    void Promise.all([fetchProjects(controller.signal), fetchWorkspaceMembers(controller.signal)])
      .then(([projectResult, workspaceMembers]) => {
        if (controller.signal.aborted || currentRequest !== requestId.current) return
        setProjects(projectResult.projects)
        setPermissions(projectResult.permissions)
        setMembers(workspaceMembers)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || (error instanceof Error && error.name === 'AbortError') || currentRequest !== requestId.current) return
        setPageError(errorMessage(error))
      })
      .finally(() => {
        if (!controller.signal.aborted && currentRequest === requestId.current) setLoading(false)
      })
    return () => controller.abort()
  }, [reloadToken])

  return { projects, setProjects, members, permissions, loading, pageError, loadWorkspace }
}
