import { useSyncExternalStore } from 'react'
import type { TaskPriority } from '../components/ui/Badge'
import { ApiError } from '../apis/client'

export type Role = 'Owner' | 'Admin' | 'Member' | 'Viewer'
export type Person = { id: string; name: string; email: string; role: Role; joined: string; color: string }
export type Budget = { amount: number; currency: 'USD' | 'EUR'; approved: number; pending: number }
export type WorkspaceProject = { id: string; name: string; key: string; description: string; color: string; memberIds: string[]; archived: boolean; open: number; done: number; budget: Budget | null }
export type Task = { id: string; reference: string; projectId: string; title: string; description: string; columnId: string; priority: TaskPriority; labels: string[]; assigneeIds: string[]; dueDate: string; checklist: { id: string; text: string; done: boolean }[]; comments: { id: string; authorId: string; text: string; time: string }[]; attachments: { id: string; name: string; size: string }[] }
export type Expense = { id: string; projectId: string; date: string; category: string; description: string; authorId: string; amount: number; status: 'Pending' | 'Approved' | 'Rejected'; receipt: string; reason: string }
export type Invitation = { id: string; email: string; role: Role; status: 'Pending' | 'Accepted' | 'Cancelled'; expires: string }
export const columns = [{ id: 'todo', name: 'To do', projectId: '' }, { id: 'prog', name: 'In progress', projectId: '' }, { id: 'rev', name: 'In review', projectId: '' }, { id: 'done', name: 'Done', projectId: '' }]
export const priorityOptions = ['highest', 'high', 'medium', 'low', 'lowest'].map(value => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }))
export const labelOptions = ['Design', 'Frontend', 'Content', 'Bug', 'SEO', 'Research']
export const projectColors = ['#1F72A8', '#0E6E77', '#1D7A52', '#B8862F', '#A9480F', '#B94141', '#6A46B3', '#44565F']

export type WorkspaceState = ReturnType<typeof import('../apis/mocks/designData').createDesignWorkspace> & { requestedWorkspaceId?: string; errorStatus?: number }
const emptyState: WorkspaceState = {
  ready: false, error: '', workspace: { id: '', name: 'Workspace', slug: '' },
  members: [], projects: [], tasks: [], expenses: [], columns, invitations: [], notifications: [],
  profile: { name: '', email: '', role: 'Owner', notifications: { assignments: true, mentions: true, comments: false, dueDates: true, budgets: true }, emailDigest: true },
}
let state: WorkspaceState = structuredClone(emptyState)
let workspaceVersion = 0
const listeners = new Set<() => void>()
export const getWorkspace = () => state
export function updateWorkspace(change: (draft: WorkspaceState) => void) {
  const next = structuredClone(state)
  change(next)
  // Preserve the design's aggregate counts while reflecting task changes immediately.
  for (const task of next.tasks) {
    const previous = state.tasks.find(item => item.id === task.id)
    const project = next.projects.find(item => item.id === task.projectId)
    if (!project) continue
    if (!previous) { if (task.columnId === 'done') project.done++; else project.open++ }
    else if ((previous.columnId === 'done') !== (task.columnId === 'done')) {
      project.done = Math.max(0, project.done + (task.columnId === 'done' ? 1 : -1))
      project.open = Math.max(0, project.open + (task.columnId === 'done' ? -1 : 1))
    }
  }
  for (const task of state.tasks.filter(item => !next.tasks.some(current => current.id === item.id))) {
    const project = next.projects.find(item => item.id === task.projectId)
    if (project) { if (task.columnId === 'done') project.done = Math.max(0, project.done - 1); else project.open = Math.max(0, project.open - 1) }
  }
  state = next
  listeners.forEach(listener => listener())
}
export function resetWorkspace(next: WorkspaceState = emptyState) { workspaceVersion++; initializing = undefined; initializingWorkspaceId = undefined; state = structuredClone(next); listeners.forEach(listener => listener()) }
let initializing: Promise<void> | undefined
let initializingWorkspaceId: string | undefined
export function initializeWorkspace(requestedWorkspaceId?: string) {
  if (state.ready && (!requestedWorkspaceId || requestedWorkspaceId === state.workspace.id)) return Promise.resolve()
  const switchingRequest = initializing && initializingWorkspaceId !== requestedWorkspaceId
  const switchingWorkspace = state.ready && requestedWorkspaceId !== state.workspace.id
  if (switchingRequest || switchingWorkspace) resetWorkspace()
  initializingWorkspaceId = requestedWorkspaceId
  const version = workspaceVersion
  if (!initializing) initializing = (async () => {
    updateWorkspace(draft => { draft.error = ''; draft.errorStatus = undefined; draft.requestedWorkspaceId = requestedWorkspaceId })
    try {
      if (import.meta.env.DEV && import.meta.env.VITE_USE_MOCKS === 'true') {
        const { createDesignWorkspace } = await import('../apis/mocks/designData')
        if (version !== workspaceVersion) return
        const seed = createDesignWorkspace()
        state = requestedWorkspaceId && requestedWorkspaceId !== seed.workspace.id
          ? { ...structuredClone(emptyState), requestedWorkspaceId, errorStatus: 404, error: 'Workspace not found.' }
          : { ...seed, requestedWorkspaceId }
        listeners.forEach(listener => listener())
      } else {
        const { api } = await import('../apis')
        const workspace = requestedWorkspaceId
          ? (await api.request('/api/v1/workspaces/{workspaceId}', 'get', { params: { workspaceId: requestedWorkspaceId } })).data
          : (await api.request('/api/v1/workspaces', 'get', { query: { perPage: 100 } })).data[0]
        if (version !== workspaceVersion) return
        if (requestedWorkspaceId && workspace?.id !== requestedWorkspaceId) throw new ApiError(404, { code: 'NOT_FOUND', message: 'Workspace not found.' })
        if (!workspace) { updateWorkspace(draft => { draft.ready = true }); return }
        const [projectResult, memberResult] = await Promise.all([
          api.request('/api/v1/workspaces/{workspaceId}/projects', 'get', { params: { workspaceId: workspace.id }, query: { perPage: 100 } }),
          api.request('/api/v1/workspaces/{workspaceId}/members', 'get', { params: { workspaceId: workspace.id }, query: { perPage: 100 } }),
        ])
        if (version !== workspaceVersion) return
        updateWorkspace(draft => {
          draft.workspace = { ...workspace, slug: workspace.id }
          draft.requestedWorkspaceId = requestedWorkspaceId
          draft.members = memberResult.data.map(member => ({ ...member, email: '', role: 'Member', joined: '', color: projectColors[0] }))
          draft.projects = projectResult.data.map(project => ({ ...project, memberIds: project.members.map(member => member.id), open: project.openTaskCount, done: 0, budget: null }))
          draft.ready = true
        })
      }
    } catch (error) { if (version === workspaceVersion) updateWorkspace(draft => { draft.requestedWorkspaceId = requestedWorkspaceId; draft.errorStatus = error instanceof ApiError ? error.status : undefined; draft.error = error instanceof Error ? error.message : 'Could not load workspace.' }) }
  })().finally(() => { if (version === workspaceVersion) initializing = undefined })
  return initializing
}
export const useWorkspace = () => useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener) } }, getWorkspace)
export function findInvitation(token: string) {
  return state.invitations.find(invite => invite.id === (token === 'mock-invite-token' ? 'invite-sara' : token))
}
export function invitationMatchesAccount(invitedEmail: unknown, accountEmail: unknown) {
  return typeof invitedEmail === 'string' && typeof accountEmail === 'string' && !!invitedEmail.trim() && invitedEmail.trim().toLowerCase() === accountEmail.trim().toLowerCase()
}
export function acceptInvitation(token: string, accountEmail: unknown) {
  const invite = findInvitation(token)
  if (!invite || invite.status !== 'Pending' || !invitationMatchesAccount(invite.email, accountEmail)) return false
  updateWorkspace(draft => { draft.invitations.find(item => item.id === invite.id)!.status = 'Accepted' })
  return true
}
export const money = (value: number, currency = 'USD') => new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: Number.isInteger(value) ? 0 : 2 }).format(value)
export const dateLabel = (value: string) => value ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(value + 'T12:00:00')) : 'No date'
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Beirut', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
export const taskLink = (task: Pick<Task, 'projectId' | 'reference'>) => `/projects/${encodeURIComponent(task.projectId)}/tasks/${encodeURIComponent(task.reference)}`
export function addTask(projectId: string, title: string, columnId = 'todo') {
  const project = state.projects.find(item => item.id === projectId)
  if (!project || !title.trim()) return
  const next = Math.max(0, ...state.tasks.filter(task => task.projectId === projectId).map(task => Number(task.reference.split('-').at(-1)) || 0)) + 1
  const task: Task = { id: crypto.randomUUID(), reference: `${project.key}-${next}`, projectId, title: title.trim(), columnId, priority: 'medium', labels: [], assigneeIds: [], dueDate: '', description: '', checklist: [], comments: [], attachments: [] }
  updateWorkspace(draft => { draft.tasks.push(task) })
  return task
}
