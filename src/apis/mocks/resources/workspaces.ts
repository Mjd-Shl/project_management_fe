import { HttpResponse } from 'msw'
import { workspaceInputSchema, invitationInputSchema } from '../../../schemas/workspaces/workspaceSchema'
import { can } from '../../../services/workspaces/workspaceRoles'
import { db } from '../db'
import { body, created, endpoint, noContent, ok, paginate, refuse, requireWorkspace } from '../helpers'

function uniqueWorkspaceId(name: string) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'workspace'
  let id = slug
  for (let n = 2; db.workspaces.some(workspace => workspace.id === id); n++) id = `${slug}-${n}`
  return id
}

export const workspaceHandlers = [
  endpoint('get', '/api/v1/workspaces', ({ request }) => HttpResponse.json(paginate(request, db.workspaces))),
  endpoint('post', '/api/v1/workspaces', async ({ request }) => {
    const { name } = await body(request, workspaceInputSchema)
    const workspace = { id: uniqueWorkspaceId(name), name, role: 'OWNER' as const }
    db.workspaces.push(workspace)
    return ok(workspace)
  }),
  endpoint('get', '/api/v1/workspaces/{workspaceId}', ({ params }) => ok(requireWorkspace(String(params.workspaceId)))),
  endpoint('patch', '/api/v1/workspaces/{workspaceId}', async ({ params, request }) => {
    const workspace = requireWorkspace(String(params.workspaceId))
    if (!can(workspace.role, 'rename')) refuse(403, 'FORBIDDEN', 'Only owners and admins can rename a workspace.')
    workspace.name = (await body(request, workspaceInputSchema)).name
    return ok(workspace)
  }),
  endpoint('delete', '/api/v1/workspaces/{workspaceId}', ({ params }) => {
    const workspace = requireWorkspace(String(params.workspaceId))
    if (!can(workspace.role, 'delete')) refuse(403, 'FORBIDDEN', 'Only the workspace owner can delete it.')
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
    if (!can(workspace.role, 'invite')) refuse(403, 'FORBIDDEN', 'Only owners and admins can invite people.')
    const { email, role } = await body(request, invitationInputSchema)
    // The backend answers 409 when this person has already been invited.
    if (db.invitations.some(row => row.workspaceId === workspace.id && row.email === email)) {
      refuse(409, 'CONFLICT', 'This person has already been invited.')
    }
    db.invitations.push({ workspaceId: workspace.id, email, role })
    return created({ email, role })
  }),
]
