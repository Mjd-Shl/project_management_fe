import { createApiClient } from './client'
// Compile-time assertions: these must remain errors after regenerating the contract.
function contractChecks() {
  const api = createApiClient()
  // @ts-expect-error An endpoint outside the contract cannot be called.
  void api.request('/api/v1/unknown', 'get', {})
  // @ts-expect-error Required path parameters cannot be omitted.
  void api.request('/api/v1/projects/{projectId}', 'get', {})
  // @ts-expect-error A budget amount must be a number.
  void api.request('/api/v1/projects/{projectId}/budget', 'put', { params: { projectId: 'website-redesign' }, body: { amount: 'wrong', currency: 'USD' } })
  void api.request('/api/v1/workspaces/{workspaceId}/projects', 'get', { params: { workspaceId: 'atlas-studio' }, query: { page: 1, archived: false } })
  // @ts-expect-error Page must be a number.
  void api.request('/api/v1/workspaces/{workspaceId}/projects', 'get', { params: { workspaceId: 'atlas-studio' }, query: { page: '2' } })
  // @ts-expect-error Unknown filter is not in the contract.
  void api.request('/api/v1/workspaces/{workspaceId}/projects', 'get', { params: { workspaceId: 'atlas-studio' }, query: { unknownFilter: true } })
  // @ts-expect-error Single-resource endpoints do not accept list queries.
  void api.request('/api/v1/me', 'get', { query: { page: 1 } })
  // @ts-expect-error Project collections do not accept DELETE.
  void api.request('/api/v1/workspaces/{workspaceId}/projects', 'delete', { params: { workspaceId: 'atlas-studio' } })
}
void contractChecks

async function authContractChecks() {
  const api = createApiClient()
  const refreshed = await api.request('/api/v1/auth/refresh', 'post', {})
  const accessToken: string = refreshed.data.accessToken
  // @ts-expect-error Backend refresh is token-only; load the user from /me.
  void refreshed.data.user
  const profile = await api.request('/api/v1/me', 'get', {})
  const email: string = profile.data.email
  void [accessToken, email]
  // @ts-expect-error The old /auth/me endpoint is not in backend main.
  void api.request('/api/v1/auth/me', 'get', {})
}
void authContractChecks
