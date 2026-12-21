import { useEffect, useState } from 'react'
import { useMatch } from 'react-router-dom'
import { api } from '../../apis'
import { useWorkspaces } from '../../hooks/workspaces/useWorkspaces'
import GlobalSearch from './GlobalSearch'

export default function WorkspaceSearch() {
  const workspace = useMatch('/w/:workspaceId/*')
  const project = useMatch('/projects/:projectId/*')
  const projectId = project?.params.projectId
  const { workspaces } = useWorkspaces()
  const [resolved, setResolved] = useState({ projectId: '', workspaceId: '' })
  useEffect(() => {
    if (!projectId) return
    const controller = new AbortController()
    void api.request('/api/v1/projects/{projectId}', 'get', { params: { projectId }, signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setResolved({ projectId, workspaceId: data.workspaceId })
      }).catch(() => { /* The project page owns its error and retry UI. */ })
    return () => controller.abort()
  }, [projectId])
  const workspaceId = workspace?.params.workspaceId ?? (projectId
    ? resolved.projectId === projectId ? resolved.workspaceId : ''
    : workspaces[0]?.id)
  return workspaceId ? <GlobalSearch key={workspaceId} workspaceId={workspaceId} /> : null
}
