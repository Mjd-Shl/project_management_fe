import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  archiveProject,
  createProject,
  restoreProject,
  updateProject,
} from '../../apis/projects/projectsApi'
import { ArchiveUndoToast } from '../../components/projects/ArchiveUndoToast'
import type { ProjectDialogTarget } from "../../types/projects"
import type { Project, ProjectValues } from "../../types/api/apiTypes"
import { useWorkspaceData } from '../workspaces/useWorkspaceData'

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

export function useProjects(workspaceId: string) {
  const {
    projects,
    setProjects,
    members,
    permissions,
    loading,
    pageError,
    loadWorkspace,
  } = useWorkspaceData(workspaceId)
  const [showArchived, setShowArchived] = useState(false)
  const [search, setSearch] = useState('')
  const [busyProjectIds, setBusyProjectIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  )
  const busyIds = useRef(new Set<string>())
  const mounted = useRef(false)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const visibleProjects = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()
    const showArchivedProjects = showArchived && permissions.canViewArchived

    return projects.filter((project) => {
      const matchesArchive = project.archived === showArchivedProjects
      const matchesSearch =
        !normalizedSearch ||
        project.name.toLowerCase().includes(normalizedSearch) ||
        project.key.toLowerCase().includes(normalizedSearch) ||
        project.description.toLowerCase().includes(normalizedSearch)
      return matchesArchive && matchesSearch
    })
  }, [permissions.canViewArchived, projects, search, showArchived])

  const setBusy = useCallback((projectId: string, busy: boolean) => {
    if (busy) busyIds.current.add(projectId)
    else busyIds.current.delete(projectId)
    if (!mounted.current) return
    setBusyProjectIds((current) => {
      const next = new Set(current)
      if (busy) next.add(projectId)
      else next.delete(projectId)
      return next
    })
  }, [])

  const saveProject = useCallback(async (project: ProjectDialogTarget, values: ProjectValues) => {
    if (project) {
      const saved = await updateProject(project.id, values)
      if (!mounted.current) return
      setProjects((current) =>
        current.map((item) => (item.id === saved.id ? saved : item)),
      )
      toast.success('Project changes saved.')
      return
    }

    const created = await createProject(workspaceId, values)
    if (!mounted.current) return
    setProjects((current) => [created, ...current])
    setShowArchived(false)
    toast.success('Project created.')
  }, [setProjects, workspaceId])

  const restore = useCallback(async (project: Project, toastId?: string | number) => {
    if (toastId !== undefined) toast.dismiss(toastId)
    if (busyIds.current.has(project.id)) return
    setBusy(project.id, true)
    try {
      await restoreProject(project.id)
      if (!mounted.current) return
      setProjects((current) =>
        current.map((item) =>
          item.id === project.id ? { ...item, archived: false } : item,
        ),
      )
      toast.success(`${project.name} restored.`)
    } catch (error) {
      if (mounted.current) {
        toast.error(`Could not restore ${project.name}: ${getErrorMessage(error)}`)
      }
    } finally {
      setBusy(project.id, false)
    }
  }, [setBusy, setProjects])

  const archive = useCallback(async (project: Project) => {
    if (!permissions.canArchive || busyIds.current.has(project.id)) return
    setBusy(project.id, true)
    try {
      await archiveProject(project.id)
      if (!mounted.current) return
      setProjects((current) =>
        current.map((item) =>
          item.id === project.id ? { ...item, archived: true } : item,
        ),
      )
      toast.custom(
        (id) => (
          <ArchiveUndoToast
            projectName={project.name}
            onUndo={() => void restore(project, id)}
            onExpire={() => toast.dismiss(id)}
          />
        ),
        { duration: Number.POSITIVE_INFINITY },
      )
    } catch (error) {
      if (mounted.current) {
        toast.error(`Could not archive ${project.name}: ${getErrorMessage(error)}`)
      }
    } finally {
      setBusy(project.id, false)
    }
  }, [permissions.canArchive, restore, setBusy, setProjects])

  return {
    archive,
    busyProjectIds,
    loadWorkspace,
    loading,
    members,
    pageError,
    permissions,
    saveProject,
    search,
    setSearch,
    setShowArchived,
    showArchived,
    visibleProjects,
  }
}
