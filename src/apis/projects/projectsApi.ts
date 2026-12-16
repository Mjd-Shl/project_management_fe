import { api } from '..';
import type { Project, ProjectUpdateValues, ProjectValues, WorkspaceMember } from "../../types/api/apiTypes";
import type { ProjectsResponse } from "../../types/api/projects/projectsApi";
export async function fetchProjects(workspaceId: string, signal?: AbortSignal): Promise<ProjectsResponse> {
  const projects: Project[] = []
  let page = 1
  for (;;) {
    const result = await api.request('/api/v1/workspaces/{workspaceId}/projects', 'get', { params: { workspaceId }, query: { page, perPage: 100 }, signal })
    projects.push(...result.data)
    if (page >= result.meta.totalPages) return { projects, permissions: result.meta.permissions }
    page++
  }
}
export async function fetchWorkspaceMembers(workspaceId: string, signal?: AbortSignal): Promise<WorkspaceMember[]> {
  const members: WorkspaceMember[] = []
  let page = 1
  for (;;) {
    const result = await api.request('/api/v1/workspaces/{workspaceId}/members', 'get', { params: { workspaceId }, query: { page, perPage: 100 }, signal })
    members.push(...result.data)
    if (page >= result.meta.totalPages) return members
    page++
  }
}
export const createProject = async (workspaceId: string, body: ProjectValues) => (await api.request('/api/v1/workspaces/{workspaceId}/projects', 'post', { params: { workspaceId }, body })).data
export const updateProject = async (projectId: string, body: ProjectUpdateValues) => (await api.request('/api/v1/projects/{projectId}', 'patch', { params: { projectId }, body })).data
export const archiveProject = (projectId: string) => api.request('/api/v1/projects/{projectId}/archive', 'post', { params: { projectId } })
export const restoreProject = (projectId: string) => api.request('/api/v1/projects/{projectId}/restore', 'post', { params: { projectId } })
