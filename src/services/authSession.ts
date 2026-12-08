import { useSyncExternalStore } from 'react'
import { api } from '../apis'
import { ApiError } from '../apis/client'
import type { components } from '../apis/schema'
import { resetWorkspace } from './workspaceStore'

type User = components['schemas']['User']
type Session = components['schemas']['LoginResponse']['data']
type State = { status: 'loading' | 'authenticated' | 'anonymous' | 'error'; user: User | null }
let state: State = { status: 'loading', user: null }
let restoring: Promise<void> | undefined
let version = 0
const listeners = new Set<() => void>()
const logoutIntentKey = 'taskline.logout-intent'
type LogoutIntent = 'pending' | 'signed-out'
let logoutIntent: LogoutIntent | undefined
let logoutRequest: Promise<void> | undefined

function readLogoutIntent() {
  try {
    const stored = localStorage.getItem(logoutIntentKey)
    if (stored === 'pending' || stored === 'signed-out') logoutIntent = stored
  } catch { /* Keep the in-memory intent if browser storage is unavailable. */ }
  return logoutIntent
}
function writeLogoutIntent(intent: LogoutIntent | undefined) {
  logoutIntent = intent
  try {
    if (intent) localStorage.setItem(logoutIntentKey, intent)
    else localStorage.removeItem(logoutIntentKey)
  } catch { /* Signing out must still work for this tab with storage disabled. */ }
}
function clearLocalSession() {
  api.setAccessToken(null)
  resetWorkspace()
  publish({ status: 'anonymous', user: null })
}
function completeServerLogout() {
  if (!logoutRequest) {
    logoutRequest = api.request('/api/v1/auth/logout', 'post', {}).catch(error => {
      // The backend also returns 401 when the refresh credential is already invalid.
      if (!(error instanceof ApiError && error.status === 401)) throw error
    }).then(() => {
      if (readLogoutIntent()) writeLogoutIntent('signed-out')
    }).finally(() => { logoutRequest = undefined })
  }
  return logoutRequest
}
async function finishPendingLogout() {
  if (readLogoutIntent() === 'pending') await completeServerLogout()
}
function publish(next: State) { state = next; listeners.forEach(listener => listener()) }
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }
export const getSessionSnapshot = () => state
export const useSession = () => useSyncExternalStore(subscribe, getSessionSnapshot)

function acceptSession(session: Session, updateToken = true) {
  if (typeof session?.accessToken !== 'string' || !session.accessToken || typeof session.user?.id !== 'string' || !session.user.id) throw new Error('The server returned an invalid session.')
  version++
  if (updateToken) api.setAccessToken(session.accessToken)
  publish({ status: 'authenticated', user: session.user })
}

function onSignOut() {
  version++
  clearLocalSession()
}
function onOnline() { void finishPendingLogout().catch(() => { /* Retry on the next online event or explicit login. */ }) }
function onStorage(event: StorageEvent) {
  if (event.key !== logoutIntentKey && event.key !== null) return
  logoutIntent = event.newValue === 'pending' || event.newValue === 'signed-out' ? event.newValue : undefined
  if (logoutIntent) { version++; clearLocalSession() }
}
window.addEventListener('auth:signout', onSignOut)
window.addEventListener('online', onOnline)
window.addEventListener('storage', onStorage)
if (import.meta.hot) import.meta.hot.dispose(() => {
  window.removeEventListener('auth:signout', onSignOut)
  window.removeEventListener('online', onOnline)
  window.removeEventListener('storage', onStorage)
})

export function restoreSession() {
  if (readLogoutIntent()) {
    clearLocalSession()
    // Retry invalidation, never refresh an intentionally terminated local session.
    return finishPendingLogout().catch(() => {})
  }
  if (!restoring) {
    const pendingVersion = version
    publish({ status: 'loading', user: null })
    restoring = api.request('/api/v1/auth/refresh', 'post', {}).then(async result => {
      if (version !== pendingVersion) return
      const accessToken = result?.data?.accessToken
      if (typeof accessToken !== 'string' || !accessToken) throw new Error('The server returned an invalid session.')
      api.setAccessToken(accessToken)
      const profile = await api.request('/api/v1/me', 'get', {})
      // /me may itself refresh after a 401; retain that newer token in the client.
      if (version === pendingVersion) acceptSession({ accessToken, user: profile?.data }, false)
    }).catch(error => {
      if (version !== pendingVersion) return
      api.setAccessToken(null)
      publish({ status: error instanceof ApiError && [401, 403].includes(error.status) ? 'anonymous' : 'error', user: null })
    }).finally(() => { restoring = undefined })
  }
  return restoring
}

export async function login(email: string, password: string) {
  const pendingVersion = ++version
  await finishPendingLogout()
  if (pendingVersion !== version) return
  const result = await api.request('/api/v1/auth/login', 'post', { body: { email, password } })
  if (pendingVersion === version) { acceptSession(result.data); writeLogoutIntent(undefined) }
}

// Public auth requests never attach a bearer token or start an automatic refresh.
// Registration currently supports both the contract's user-only response and
// backend main's session envelope; forgot/reset still await TL-118 integration.
export async function publicAuthRequest(action: 'register' | 'forgot-password' | 'reset-password', body: object): Promise<unknown> {
  const response = await fetch(`${(import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')}/api/v1/auth/${action}`, {
    method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body),
  })
  const text = await response.text()
  let payload
  try { payload = text ? JSON.parse(text) : undefined } catch {
    throw new ApiError(response.ok ? 502 : response.status, { code: 'INVALID_RESPONSE', message: 'The API returned an invalid response. Please try again.' })
  }
  if (!response.ok) throw new ApiError(response.status, {
    code: payload?.error?.code ?? 'HTTP_ERROR', message: payload?.error?.message ?? `Request failed (${response.status}).`, fields: payload?.error?.fields,
  })
  if (action === 'reset-password') {
    api.setAccessToken(null)
    version++
    publish({ status: 'anonymous', user: null })
  }
  return payload?.data
}

export async function signup(name: string, email: string, password: string) {
  const pendingVersion = ++version
  await finishPendingLogout()
  if (pendingVersion !== version) return
  const session = await publicAuthRequest('register', { name, email, password }) as Session | undefined
  if (pendingVersion !== version) return
  if (session?.accessToken) { acceptSession(session); writeLogoutIntent(undefined) }
  else await login(email, password)
}

export async function logout() {
  // Invalidate pending login/restore responses immediately, even if logout is slow.
  version++
  // Only this non-sensitive intent is persisted; never tokens or user information.
  writeLogoutIntent('pending')
  const request = completeServerLogout()
  clearLocalSession()
  await request
}
