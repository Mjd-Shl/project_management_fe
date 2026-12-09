import { createApiClient } from './client'
export const api = createApiClient({
  baseUrl: import.meta.env.VITE_API_BASE_URL,
  onSignOut: () => window.dispatchEvent(new Event('auth:signout')),
})
// The active workspace. A live binding: services that import `workspaceId`
// read the current value at call time. The workspace routes keep it in sync
// with the `/w/:workspaceId` URL; the default matches the first seeded
// mock workspace so deep links into project views keep working.
export let workspaceId = 'atlas-studio'
export function setActiveWorkspaceId(id: string) {
  workspaceId = id
}
