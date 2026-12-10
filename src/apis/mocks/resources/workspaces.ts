import { HttpResponse } from 'msw'
import { z } from 'zod'
import { db } from '../db'
import { body, endpoint, noContent, ok, paginate, refuse, requireWorkspace } from '../helpers'

const workspaceInput = z.object({ name: z.string().trim().min(1, 'A workspace name is required.').max(80, 'Use at most 80 characters.') })
const invitationInput = z.object({ emails: z.array(z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.'))).min(1, 'Add at least one email.').max(20, 'Invite at most 20 people at once.') })

function uniqueWorkspaceId(name: string) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'workspace'
  let id = slug
  for (let n = 2; db.workspaces.some(workspace => workspace.id === id); n++) id = `${slug}-${n}`
  return id
}

export const workspaceHandlers = [
  endpoint('get', '/api/v1/workspaces', ({ request }) => HttpResponse.json(paginate(request, db.workspaces))),
  endpoint('post', '/api/v1/workspaces', async ({ request }) => {
    const { name } = await body(request, workspaceInput)
    if (db.workspaces.some(workspace => workspace.name.toLowerCase() === name.toLowerCase())) refuse(409, 'CONFLICT', 'A workspace with this name already exists.')
    const workspace = { id: uniqueWorkspaceId(name), name, role: 'OWNER' as const }
    db.workspaces.push(workspace)
    return ok(workspace)
  }),
  endpoint('get', '/api/v1/workspaces/{workspaceId}', ({ params }) => ok(requireWorkspace(String(params.workspaceId)))),
  endpoint('patch', '/api/v1/workspaces/{workspaceId}', async ({ params, request }) => {
    const workspace = requireWorkspace(String(params.workspaceId))
    if (workspace.role !== 'OWNER' && workspace.role !== 'ADMIN') refuse(403, 'FORBIDDEN', 'Only owners and admins can rename a workspace.')
    workspace.name = (await body(request, workspaceInput)).name
    return ok(workspace)
  }),
  endpoint('delete', '/api/v1/workspaces/{workspaceId}', ({ params }) => {
    const workspace = requireWorkspace(String(params.workspaceId))
    if (workspace.role !== 'OWNER') refuse(403, 'FORBIDDEN', 'Only the workspace owner can delete it.')
    const projectIds = new Set(db.projects.filter(project => project.workspaceId === workspace.id).map(project => project.id))
    const taskIds = new Set(db.tasks.filter(task => projectIds.has(task.projectId)).map(task => task.id))
    db.workspaces = db.workspaces.filter(row => row.id !== workspace.id)
    db.projects = db.projects.filter(project => !projectIds.has(project.id))
    db.columns = db.columns.filter(column => !projectIds.has(column.projectId))
    db.tasks = db.tasks.filter(task => !projectIds.has(task.projectId))
    db.comments = db.comments.filter(comment => !taskIds.has(comment.taskId))
    db.budgets = db.budgets.filter(budget => !projectIds.has(budget.projectId))
    db.expenses = db.expenses.filter(expense => !projectIds.has(expense.projectId))
    db.invitations = db.invitations.filter(invitation => invitation.workspaceId !== workspace.id)
    return noContent()
  }),
  endpoint('get', '/api/v1/workspaces/{workspaceId}/members', ({ request, params }) => {
    requireWorkspace(String(params.workspaceId))
    return HttpResponse.json(paginate(request, db.members))
  }),
  endpoint('post', '/api/v1/workspaces/{workspaceId}/invitations', async ({ params, request }) => {
    const workspace = requireWorkspace(String(params.workspaceId))
    if (workspace.role !== 'OWNER' && workspace.role !== 'ADMIN') refuse(403, 'FORBIDDEN', 'Only owners and admins can invite people.')
    const emails = [...new Set((await body(request, invitationInput)).emails)]
    for (const email of emails) {
      if (!db.invitations.some(invitation => invitation.workspaceId === workspace.id && invitation.email === email)) {
        db.invitations.push({ workspaceId: workspace.id, email, role: 'MEMBER' })
      }
    }
    return ok({ invited: emails, role: 'MEMBER' as const })
  }),
]
