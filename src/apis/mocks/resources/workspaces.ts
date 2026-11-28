import { HttpResponse } from 'msw'
import { db } from '../db'
import { endpoint, ok, paginate, requireWorkspace } from '../helpers'
export const workspaceHandlers = [
  endpoint('get', '/api/v1/workspaces', ({ request }) => HttpResponse.json(paginate(request, [db.workspace]))),
  endpoint('get', '/api/v1/workspaces/{workspaceId}', ({ params }) => { requireWorkspace(String(params.workspaceId)); return ok(db.workspace) }),
  endpoint('get', '/api/v1/workspaces/{workspaceId}/members', ({ request, params }) => {
    requireWorkspace(String(params.workspaceId))
    return HttpResponse.json(paginate(request, db.members))
  }),
]
