import { HttpResponse } from 'msw'
import { projectEditSchema, projectSchema } from '../../../schemas/projects/projectSchema'
import type { ProjectValues } from "../../../types/api/apiTypes"
import { booleanQuerySchema } from "../../../schemas/common/querySchema"
import { db, projectView } from '../db'
import { body, endpoint, noContent, ok, paginate, permissions, refuse, requireProject, requireWorkspace } from '../helpers'
function values(input: ProjectValues, excludeId?: string) {
  if (input.memberIds.some(id => !db.members.some(member => member.id === id))) refuse(400, 'VALIDATION', 'Unknown project member.')
  if (db.projects.some(project => project.key === input.key && project.id !== excludeId)) refuse(409, 'CONFLICT', 'Project key already exists.')
  const { memberIds, ...rest } = input
  return { ...rest, members: db.members.filter(member => memberIds.includes(member.id)) }
}
export const projectHandlers = [
  endpoint('get', '/api/v1/workspaces/{workspaceId}/projects', ({ params, request }) => {
    const workspace = requireWorkspace(String(params.workspaceId))
    const filter = booleanQuerySchema.nullable().safeParse(new URL(request.url).searchParams.get('archived'))
    if (!filter.success) refuse(400, 'VALIDATION', 'Invalid archived filter.')
    const archived = filter.data
    const result = paginate(request, db.projects.filter(project => project.workspaceId === workspace.id && (archived === null || project.archived === archived)).map(projectView))
    return HttpResponse.json({ ...result, meta: { ...result.meta, permissions } })
  }),
  endpoint('post', '/api/v1/workspaces/{workspaceId}/projects', async ({ params, request }) => {
    const workspace = requireWorkspace(String(params.workspaceId))
    const project = { ...values(await body(request, projectSchema)), id: crypto.randomUUID(), workspaceId: workspace.id, archived: false }
    db.projects.push(project)
    return ok(projectView(project))
  }),
  endpoint('get', '/api/v1/projects/{projectId}', ({ params }) => ok(projectView(requireProject(String(params.projectId))))),
  endpoint('patch', '/api/v1/projects/{projectId}', async ({ params, request }) => {
    const project = requireProject(String(params.projectId))
    const input = await body(request, projectEditSchema)
    Object.assign(project, values({ ...input, key: project.key }, project.id))
    return ok(projectView(project))
  }),
  endpoint('post', '/api/v1/projects/{projectId}/archive', ({ params }) => { requireProject(String(params.projectId)).archived = true; return noContent() }),
  endpoint('post', '/api/v1/projects/{projectId}/restore', ({ params }) => { requireProject(String(params.projectId)).archived = false; return noContent() }),
]
