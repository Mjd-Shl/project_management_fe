import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchProjects, fetchWorkspaceMembers } from '../../apis/projects/projectsApi'
import type { Project, WorkspaceMember, WorkspacePermissions } from "../../types/api/apiTypes"

const emptyPermissions: WorkspacePermissions = {
  canCreate: false,
  canEdit: false,
  canArchive: false,
  canViewArchived: false,
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

export function useWorkspaceData(workspaceId: string) {
  const [projects, setProjects] = useState<Project[]>([])
  const [members, setMembers] = useState<WorkspaceMember[]>([])
  const [permissions, setPermissions] = useState(emptyPermissions)
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const activeRequest = useRef<AbortController | null>(null)
  const requestId = useRef(0)

  const loadWorkspace = useCallback(async () => {
    activeRequest.current?.abort()
    const controller = new AbortController()
    activeRequest.current = controller
    const currentRequest = ++requestId.current
    setLoading(true)
    setPageError('')

    try {
      const [projectResult, workspaceMembers] = await Promise.all([
        fetchProjects(workspaceId, controller.signal),
        fetchWorkspaceMembers(workspaceId, controller.signal),
      ])
      if (controller.signal.aborted || currentRequest !== requestId.current) return
      setProjects(projectResult.projects)
      setPermissions(projectResult.permissions)
      setMembers(workspaceMembers)
    } catch (error) {
      if (controller.signal.aborted || currentRequest !== requestId.current) return
      setPageError(getErrorMessage(error))
      controller.abort()
    } finally {
      if (currentRequest === requestId.current) {
        if (activeRequest.current === controller) activeRequest.current = null
        setLoading(false)
      }
    }
  }, [workspaceId])

  useEffect(() => {
    // Initial workspace fetch is a side effect; loadWorkspace owns its state transitions.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadWorkspace()
    return () => {
      requestId.current += 1
      activeRequest.current?.abort()
      activeRequest.current = null
    }
  }, [loadWorkspace])

  useEffect(() => {
    function onSignOut() {
      requestId.current += 1
      activeRequest.current?.abort()
      activeRequest.current = null
      setProjects([])
      setMembers([])
      setPermissions(emptyPermissions)
      setLoading(false)
      setPageError('Your session has expired. Please sign in again.')
    }

    window.addEventListener('auth:signout', onSignOut)
    return () => window.removeEventListener('auth:signout', onSignOut)
  }, [])

  return { projects, setProjects, members, permissions, loading, pageError, loadWorkspace }
}
