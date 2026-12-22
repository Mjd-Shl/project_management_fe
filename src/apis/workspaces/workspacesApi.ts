import { api } from '..'
import type { WorkspaceInvitationResult } from "../../types/workspaces"
import type { Workspace } from "../../types/api/apiTypes"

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
/** Invites each address as a MEMBER, one request per person (the backend
 *  contract has no bulk invitation). Failures never reject: the caller gets
 *  how many worked and which addresses failed. */
export async function inviteToWorkspace(workspaceId: string, emails: string[]): Promise<WorkspaceInvitationResult> {
  const results = await Promise.allSettled(
    emails.map((email) =>
      api.request('/api/v1/workspaces/{workspaceId}/invitations', 'post', {
        params: { workspaceId },
        body: { email, role: 'MEMBER' },
      }),
    ),
  )
  return {
    invited: results.filter((result) => result.status === 'fulfilled').length,
    failed: emails.filter((_, index) => results[index].status === 'rejected'),
  }
}
