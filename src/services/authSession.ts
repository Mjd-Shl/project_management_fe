import { useSyncExternalStore } from 'react'
import { api } from '../apis'
import { ApiError } from '../apis/client'
import type { components } from '../apis/schema'

type User = components['schemas']['Member']
type Session = components['schemas']['Session']
type State = { status: 'loading' | 'authenticated' | 'anonymous' | 'error'; user: User | null }
let state: State = { status: 'loading', user: null }
let restoring: Promise<void> | undefined
let version = 0
const listeners = new Set<() => void>()
function publish(next: State) { state = next; listeners.forEach(listener => listener()) }
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }
export const getSessionSnapshot = () => state
export const useSession = () => useSyncExternalStore(subscribe, getSessionSnapshot)

function acceptSession(session: Session) {
  if (typeof session?.accessToken !== 'string' || !session.accessToken || typeof session.user?.id !== 'string' || !session.user.id) throw new Error('The server returned an invalid session.')
  version++
  api.setAccessToken(session.accessToken)
  publish({ status: 'authenticated', user: session.user })
}

function onSignOut() {
  version++
  publish({ status: 'anonymous', user: null })
}
window.addEventListener('auth:signout', onSignOut)
if (import.meta.hot) import.meta.hot.dispose(() => window.removeEventListener('auth:signout', onSignOut))

export function restoreSession() {
  if (!restoring) {
    const pendingVersion = version
    publish({ status: 'loading', user: null })
    restoring = api.request('/api/v1/auth/refresh', 'post', {}).then(result => {
      if (version === pendingVersion) acceptSession(result.data)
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
  const result = await api.request('/api/v1/auth/login', 'post', { body: { email, password } })
  if (pendingVersion === version) acceptSession(result.data)
}

// Provisional TL-107/TL-118 operations, absent from the current generated contract.
// Keep these calls isolated until the backend contract is merged and regenerated.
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
  const session = await publicAuthRequest('register', { name, email, password }) as Session | undefined
  if (pendingVersion !== version) return
  if (session?.accessToken) acceptSession(session)
  else await login(email, password)
}

export async function logout() {
  // Invalidate pending login/restore responses immediately, even if logout is slow.
  version++
  const request = api.request('/api/v1/auth/logout', 'post', {})
  api.setAccessToken(null)
  publish({ status: 'anonymous', user: null })
  await request
}
