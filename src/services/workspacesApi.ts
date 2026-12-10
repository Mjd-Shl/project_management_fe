import { api } from '../apis'
import type { Workspace } from '../types/apiTypes'

export async function fetchWorkspaces(): Promise<Workspace[]> {
  const workspaces: Workspace[] = []
  let page = 1
  for (;;) {
    const result = await api.request('/api/v1/workspaces', 'get', { query: { page, perPage: 100 } })
    workspaces.push(...result.data)
    if (page >= result.meta.totalPages) return workspaces
    page++
  }
}
export const createWorkspace = async (name: string) =>
  (await api.request('/api/v1/workspaces', 'post', { body: { name } })).data
export const renameWorkspace = async (workspaceId: string, name: string) =>
  (await api.request('/api/v1/workspaces/{workspaceId}', 'patch', { params: { workspaceId }, body: { name } })).data
export const deleteWorkspace = (workspaceId: string) =>
  api.request('/api/v1/workspaces/{workspaceId}', 'delete', { params: { workspaceId } })
export const inviteToWorkspace = async (workspaceId: string, emails: string[]) =>
  (await api.request('/api/v1/workspaces/{workspaceId}/invitations', 'post', { params: { workspaceId }, body: { emails } })).data
