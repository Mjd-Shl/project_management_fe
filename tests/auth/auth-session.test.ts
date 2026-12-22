import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { authHandlers } from '../../src/apis/mocks/resources/auth'
import { pendingAuthHandlers } from '../helpers/authHandlers'
import { db, resetDb } from '../../src/apis/mocks/db'
import type { PublicAuthPayloads } from '../../src/types/auth'

const server = setupServer(...pendingAuthHandlers, ...authHandlers)
let auth: typeof import('../../src/services/auth/authSession')
let api: (typeof import('../../src/apis'))['api']
let requests: Request[]
let fetchInits: RequestInit[]
const storageWrite = vi.fn()
const base = 'http://localhost/api/v1/auth'
const publicAuthBodies: PublicAuthPayloads = {
  register: { name: 'Maya', email: 'user@example.com', password: 'Test123!' },
  'forgot-password': { email: 'user@example.com' },
  'reset-password': { token: 'mock-reset-token', password: 'Test123!' },
}
const returnedSession = { data: { accessToken: 'replacement-token', user: { id: 'maya', name: 'Maya', avatarUrl: null } } }
function deferred() { let resolve!: () => void; const promise = new Promise<void>(done => { resolve = done }); return { promise, resolve } }

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())
beforeEach(async () => {
  resetDb()
  vi.resetModules()
  storageWrite.mockClear()
  const values = new Map<string, string>()
  storageWrite.mockImplementation((key: string, value: string) => { values.set(key, value) })
  const storage = { setItem: storageWrite, getItem: vi.fn((key: string) => values.get(key) ?? null), removeItem: vi.fn((key: string) => { values.delete(key) }) }
  vi.stubGlobal('window', Object.assign(new EventTarget(), { localStorage: storage, sessionStorage: storage }))
  vi.stubGlobal('localStorage', storage)
  vi.stubGlobal('sessionStorage', storage)
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost')
  requests = []
  fetchInits = []
  const transport = globalThis.fetch
  vi.stubGlobal('fetch', ((input, init) => { fetchInits.push(init ?? {}); return transport(input, init) }) as typeof fetch)
  server.events.on('request:start', ({ request }) => { requests.push(request) })
  auth = await import('../../src/services/auth/authSession')
  api = (await import('../../src/apis')).api
})
afterEach(() => {
  server.resetHandlers()
  server.events.removeAllListeners()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('auth service with mock backend', () => {
  it('keeps a failed logout signed out after a module reload without sending refresh', async () => {
    await auth.login('user@example.com', 'Test123!')
    server.use(http.post(`${base}/logout`, () => HttpResponse.error()))
    await expect(auth.logout()).rejects.toThrow()
    expect(localStorage.getItem('taskline.logout-intent')).toBe('pending')
    vi.resetModules()
    vi.stubGlobal('window', Object.assign(new EventTarget(), { localStorage, sessionStorage }))
    auth = await import('../../src/services/auth/authSession')
    server.resetHandlers()
    await auth.restoreSession()
    expect(auth.getSessionSnapshot()).toEqual({ status: 'anonymous', user: null })
    expect(requests.some(request => request.url.endsWith('/refresh'))).toBe(false)
    expect(db.session.active).toBe(false)
    expect(localStorage.getItem('taskline.logout-intent')).toBe('signed-out')
    expect(storageWrite.mock.calls.every(([key, value]) => key === 'taskline.logout-intent' && ['pending', 'signed-out'].includes(value))).toBe(true)
  })
  it('retries a failed logout once when online events arrive together', async () => {
    await auth.login('user@example.com', 'Test123!')
    server.use(http.post(`${base}/logout`, () => HttpResponse.error()))
    await expect(auth.logout()).rejects.toThrow()
    server.resetHandlers()
    window.dispatchEvent(new Event('online'))
    window.dispatchEvent(new Event('online'))
    await vi.waitFor(() => expect(localStorage.getItem('taskline.logout-intent')).toBe('signed-out'))
    expect(requests.filter(request => request.url.endsWith('/logout'))).toHaveLength(2)
    expect(db.session.active).toBe(false)
    expect(auth.getSessionSnapshot().status).toBe('anonymous')
  })
  it('waits for pending server logout before sending an explicit login', async () => {
    await auth.login('user@example.com', 'Test123!')
    const started = deferred(), release = deferred()
    server.use(http.post(`${base}/logout`, async () => { started.resolve(); await release.promise; return new HttpResponse(null, { status: 204 }) }))
    const signingOut = auth.logout()
    await started.promise
    const signingIn = auth.login('new@example.com', 'Test123!')
    expect(requests.filter(request => request.url.endsWith('/login'))).toHaveLength(1)
    release.resolve()
    await Promise.all([signingOut, signingIn])
    expect(requests.map(request => new URL(request.url).pathname)).toEqual(['/api/v1/auth/login', '/api/v1/auth/logout', '/api/v1/auth/login'])
    expect(auth.getSessionSnapshot().status).toBe('authenticated')
    expect(localStorage.getItem('taskline.logout-intent')).toBeNull()
  })
  it('does not clear the sign-out marker when a new login fails', async () => {
    await auth.login('user@example.com', 'Test123!')
    await auth.logout()
    server.use(http.post(`${base}/login`, () => HttpResponse.json({ error: { code: 'INVALID_CREDENTIALS', message: 'Incorrect credentials' } }, { status: 401 })))
    await expect(auth.login('user@example.com', 'wrong')).rejects.toMatchObject({ status: 401 })
    await auth.restoreSession()
    expect(localStorage.getItem('taskline.logout-intent')).toBe('signed-out')
    expect(auth.getSessionSnapshot().status).toBe('anonymous')
    expect(requests.some(request => request.url.endsWith('/refresh'))).toBe(false)
  })
  it('clears sign-out intent after a successful explicit signup', async () => {
    await auth.login('user@example.com', 'Test123!')
    await auth.logout()
    await auth.signup('New User', 'new@example.com', 'Test123!')
    expect(auth.getSessionSnapshot().status).toBe('authenticated')
    expect(localStorage.getItem('taskline.logout-intent')).toBeNull()
    await auth.restoreSession()
    expect(auth.getSessionSnapshot().status).toBe('authenticated')
  })
  it('treats server logout 401 as an already-invalidated refresh credential', async () => {
    await auth.login('user@example.com', 'Test123!')
    server.use(http.post(`${base}/logout`, () => HttpResponse.json({ error: { code: 'INVALID_REFRESH_TOKEN', message: 'Already invalid' } }, { status: 401 })))
    await auth.logout()
    await auth.restoreSession()
    expect(auth.getSessionSnapshot().status).toBe('anonymous')
    expect(localStorage.getItem('taskline.logout-intent')).toBe('signed-out')
    expect(requests.some(request => request.url.endsWith('/refresh'))).toBe(false)
  })
  it('deduplicates simultaneous explicit logout requests', async () => {
    await auth.login('user@example.com', 'Test123!')
    await Promise.all([auth.logout(), auth.logout()])
    expect(requests.filter(request => request.url.endsWith('/logout'))).toHaveLength(1)
    expect(auth.getSessionSnapshot().status).toBe('anonymous')
  })
  it('keeps local sign-out effective when browser storage throws', async () => {
    await auth.login('user@example.com', 'Test123!')
    vi.mocked(localStorage.getItem).mockImplementation(() => { throw new Error('Storage unavailable') })
    storageWrite.mockImplementation(() => { throw new Error('Storage unavailable') })
    await auth.logout()
    await auth.restoreSession()
    expect(auth.getSessionSnapshot().status).toBe('anonymous')
    expect(requests.some(request => request.url.endsWith('/refresh'))).toBe(false)
  })
  it('responds to sign-out from another tab', async () => {
    await auth.login('user@example.com', 'Test123!')
    window.dispatchEvent(Object.assign(new Event('storage'), { key: 'taskline.logout-intent', newValue: 'pending' }))
    expect(auth.getSessionSnapshot()).toEqual({ status: 'anonymous', user: null })
  })
  it('restores a token-only backend refresh by authenticating GET /api/v1/me', async () => {
    server.use(http.post(`${base}/refresh`, () => HttpResponse.json({ data: { accessToken: 'restored-access' } })))
    server.use(http.get('http://localhost/api/v1/me', ({ request }) => {
      expect(request.headers.get('Authorization')).toBe('Bearer restored-access')
      expect(auth.getSessionSnapshot().status).toBe('loading')
      return HttpResponse.json({ data: { id: 'real-user', name: 'Restored User', email: 'restored@example.com' } })
    }))
    await Promise.all([auth.restoreSession(), auth.restoreSession()])
    expect(requests.map(request => new URL(request.url).pathname)).toEqual(['/api/v1/auth/refresh', '/api/v1/me'])
    expect(auth.getSessionSnapshot()).toMatchObject({ status: 'authenticated', user: { id: 'real-user', email: 'restored@example.com' } })
    expect(storageWrite).not.toHaveBeenCalled()
  })
  it.each([null, {}, { id: '' }])('rejects invalid profile data after a successful token-only refresh: %j', async data => {
    server.use(http.get('http://localhost/api/v1/me', () => HttpResponse.json({ data })))
    await auth.restoreSession()
    expect(auth.getSessionSnapshot()).toEqual({ status: 'error', user: null })
    server.resetHandlers()
    await auth.restoreSession()
    expect(auth.getSessionSnapshot().status).toBe('authenticated')
  })
  it.each([403, 503])('handles GET /me HTTP %i without leaving a signed-in session', async status => {
    server.use(http.get('http://localhost/api/v1/me', () => HttpResponse.json({ error: { code: 'UNAVAILABLE', message: 'Profile unavailable' } }, { status })))
    await auth.restoreSession()
    expect(auth.getSessionSnapshot()).toEqual({ status: status === 403 ? 'anonymous' : 'error', user: null })
    expect(storageWrite).not.toHaveBeenCalled()
  })
  it('does not restore a profile response that completes after logout', async () => {
    const started = deferred(), release = deferred()
    server.use(http.get('http://localhost/api/v1/me', async () => { started.resolve(); await release.promise; return HttpResponse.json({ data: { id: 'stale', name: 'Stale User', email: 'stale@example.com' } }) }))
    const pending = auth.restoreSession()
    await started.promise
    await auth.logout()
    release.resolve()
    await pending
    expect(auth.getSessionSnapshot()).toEqual({ status: 'anonymous', user: null })
  })
  it('keeps a newer token when loading the restored profile triggers one refresh', async () => {
    let refreshes = 0
    const profileTokens: (string | null)[] = []
    server.use(http.post(`${base}/refresh`, () => HttpResponse.json({ data: { accessToken: `token-${++refreshes}` } })))
    server.use(http.get('http://localhost/api/v1/me', ({ request }) => {
      profileTokens.push(request.headers.get('Authorization'))
      if (profileTokens.length === 1) return HttpResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Expired' } }, { status: 401 })
      return HttpResponse.json({ data: { id: 'restored', name: 'Restored', email: 'restored@example.com' } })
    }))
    await auth.restoreSession()
    await api.request('/api/v1/me', 'get', {})
    expect(profileTokens).toEqual(['Bearer token-1', 'Bearer token-2', 'Bearer token-2'])
    expect(refreshes).toBe(2)
    expect(auth.getSessionSnapshot().status).toBe('authenticated')
  })
  it.each(['register', 'forgot-password', 'reset-password'] as const)('checklist: %s handles all requested failure statuses without authentication', async action => {
    for (const status of [400, 401, 403, 404, 409, 422, 429, 500, 503]) {
      server.use(http.post(`${base}/${action}`, () => HttpResponse.json({ error: { code: 'QA_FAILURE', message: 'Try again.' } }, { status })))
      await expect(auth.publicAuthRequest(action, publicAuthBodies[action])).rejects.toMatchObject({ status })
      expect(auth.getSessionSnapshot().user).toBeNull()
    }
    expect(requests).toHaveLength(9)
  })
  it.each(['register', 'forgot-password', 'reset-password'] as const)('checklist: %s handles interrupted transport and invalid JSON', async action => {
    server.use(http.post(`${base}/${action}`, () => new HttpResponse('{broken', { status: 200 })))
    await expect(auth.publicAuthRequest(action, publicAuthBodies[action])).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('Timed out', 'TimeoutError')))
    await expect(auth.publicAuthRequest(action, publicAuthBodies[action])).rejects.toMatchObject({ name: 'TimeoutError' })
    expect(auth.getSessionSnapshot().user).toBeNull()
  })
  it('checklist: login network failure does not authenticate', async () => {
    server.use(http.post(`${base}/login`, () => HttpResponse.error()))
    await expect(auth.login('user@example.com', 'Test123!')).rejects.toThrow()
    expect(auth.getSessionSnapshot().user).toBeNull()
  })
  it.each([400, 401, 403, 404, 409, 422, 429, 500, 503])('checklist: failed login HTTP %i never establishes a session and can retry', async status => {
    server.use(http.post(`${base}/login`, () => HttpResponse.json({ error: { code: 'QA_FAILURE', message: 'Try again.' } }, { status })))
    await expect(auth.login('user@example.com', 'Test123!')).rejects.toMatchObject({ status })
    expect(auth.getSessionSnapshot().user).toBeNull()
    expect(requests).toHaveLength(1)
    server.resetHandlers()
    await auth.login('user@example.com', 'Test123!')
    expect(auth.getSessionSnapshot().status).toBe('authenticated')
  })
  it.each(['register', 'forgot-password', 'reset-password'] as const)('checklist: %s network rejection is retryable', async action => {
    server.use(http.post(`${base}/${action}`, () => HttpResponse.error()))
    await expect(auth.publicAuthRequest(action, publicAuthBodies[action])).rejects.toThrow()
    expect(auth.getSessionSnapshot().user).toBeNull()
    server.use(http.post(`${base}/${action}`, () => new HttpResponse(null, { status: 204 })))
    await expect(auth.publicAuthRequest(action, publicAuthBodies[action])).resolves.toBeUndefined()
  })
  it.each([{}, { data: {} }, { data: { accessToken: '', user: { id: 'x' } } }, { data: { accessToken: 123 } }])('checklist: malformed startup refresh produces a retryable error: %j', async payload => {
    server.use(http.post(`${base}/refresh`, () => HttpResponse.json(payload)))
    await auth.restoreSession()
    expect(auth.getSessionSnapshot()).toEqual({ status: 'error', user: null })
    server.resetHandlers()
    await auth.restoreSession()
    expect(auth.getSessionSnapshot().status).toBe('authenticated')
  })
  it('checklist: navigation-independent delayed login settles after release', async () => {
    const started = deferred(), release = deferred()
    server.use(http.post(`${base}/login`, async () => { started.resolve(); await release.promise; return HttpResponse.json(returnedSession) }))
    const request = auth.login('user@example.com', 'Test123!')
    await started.promise
    expect(auth.getSessionSnapshot().user).toBeNull()
    release.resolve()
    await request
    expect(auth.getSessionSnapshot().status).toBe('authenticated')
  })
  it('BUG-004: failed logout must not silently restore an intentionally terminated local session', async () => {
    await auth.login('user@example.com', 'Test123!')
    server.use(http.post(`${base}/logout`, () => HttpResponse.error()))
    await expect(auth.logout()).rejects.toThrow()
    expect(auth.getSessionSnapshot().status).toBe('anonymous')
    server.resetHandlers()
    await auth.restoreSession()
    expect(auth.getSessionSnapshot().status).toBe('anonymous')
  })
  it('sends login as JSON with cookies and attaches its token to protected calls', async () => {
    await auth.login('user@example.com', 'Test123!')
    expect(auth.getSessionSnapshot().status).toBe('authenticated')
    await api.request('/api/v1/me', 'get', {})
    expect(requests[0].method).toBe('POST')
    expect(fetchInits[0].credentials).toBe('include')
    expect(requests[0].headers.get('Content-Type')).toBe('application/json')
    expect(requests[1].headers.get('Authorization')).toBe('Bearer atlas-access-token')
    expect(storageWrite).not.toHaveBeenCalled()
  })
  it('registers with the correct payload and accepts the returned session', async () => {
    let sent: unknown
    server.use(http.post(`${base}/register`, async ({ request }) => { sent = await request.json(); return HttpResponse.json(returnedSession) }))
    await auth.signup('Maya', 'new@example.com', 'Test123!')
    expect(sent).toEqual({ name: 'Maya', email: 'new@example.com', password: 'Test123!' })
    expect(auth.getSessionSnapshot()).toMatchObject({ status: 'authenticated', user: { id: 'maya' } })
    expect(requests).toHaveLength(1)
    expect(fetchInits[0].credentials).toBe('include')
    expect(storageWrite).not.toHaveBeenCalled()
  })
  it('falls back to login when registration does not issue an access token', async () => {
    server.use(http.post(`${base}/register`, () => new HttpResponse(null, { status: 204 })))
    await auth.signup('Maya', 'new@example.com', 'Test123!')
    expect(requests.map(request => new URL(request.url).pathname)).toEqual(['/api/v1/auth/register', '/api/v1/auth/login'])
    expect(auth.getSessionSnapshot().status).toBe('authenticated')
  })
  it('preserves duplicate email fields and keeps the session signed out', async () => {
    await expect(auth.signup('Maya', 'maya@atlasstudio.co', 'Test123!')).rejects.toMatchObject({ status: 409, code: 'EMAIL_TAKEN', fields: { email: ['An account with this email already exists.'] } })
    expect(auth.getSessionSnapshot().user).toBeNull()
    expect(requests).toHaveLength(1)
  })
  it('shares one startup refresh and restores the user without browser storage', async () => {
    await Promise.all([auth.restoreSession(), auth.restoreSession(), auth.restoreSession()])
    expect(requests).toHaveLength(2)
    expect(requests[0].url).toBe(`${base}/refresh`)
    expect(fetchInits[0].credentials).toBe('include')
    expect(requests[0].headers.has('Authorization')).toBe(false)
    expect(requests[1].url).toBe('http://localhost/api/v1/me')
    expect(requests[1].headers.get('Authorization')).toBe('Bearer atlas-access-token')
    expect(auth.getSessionSnapshot().status).toBe('authenticated')
    expect(storageWrite).not.toHaveBeenCalled()
  })
  it.each([401, 403])('treats refresh %i as signed out', async status => {
    server.use(http.post(`${base}/refresh`, () => HttpResponse.json({ error: { code: 'EXPIRED', message: 'Expired.' } }, { status })))
    await auth.restoreSession()
    expect(auth.getSessionSnapshot()).toEqual({ status: 'anonymous', user: null })
  })
  it.each(['network', 'server'])('shows a retryable session error for a %s failure', async failure => {
    server.use(http.post(`${base}/refresh`, () => failure === 'network' ? HttpResponse.error() : HttpResponse.json({ error: { code: 'UNAVAILABLE', message: 'Try later.' } }, { status: 503 })))
    await auth.restoreSession()
    expect(auth.getSessionSnapshot().status).toBe('error')
    server.resetHandlers()
    await auth.restoreSession()
    expect(auth.getSessionSnapshot().status).toBe('authenticated')
  })
  it('signs out after the backend rejects an expired session', async () => {
    await auth.login('user@example.com', 'Test123!')
    db.session.active = false
    await expect(api.request('/api/v1/me', 'get', {})).rejects.toMatchObject({ status: 401 })
    expect(auth.getSessionSnapshot()).toEqual({ status: 'anonymous', user: null })
    expect(requests.filter(request => request.url.endsWith('/refresh'))).toHaveLength(1)
  })
  it('clears memory immediately on logout, including if the endpoint fails', async () => {
    await auth.login('user@example.com', 'Test123!')
    server.use(http.post(`${base}/logout`, () => HttpResponse.json({ error: { code: 'UNAVAILABLE', message: 'Offline.' } }, { status: 503 })))
    await expect(auth.logout()).rejects.toMatchObject({ status: 503 })
    expect(auth.getSessionSnapshot()).toEqual({ status: 'anonymous', user: null })
  })
  it('sends logout with the current bearer token before clearing memory', async () => {
    await auth.login('user@example.com', 'Test123!')
    await auth.logout()
    expect(requests.at(-1)?.headers.get('Authorization')).toBe('Bearer atlas-access-token')
    expect(fetchInits.at(-1)?.credentials).toBe('include')
    expect(auth.getSessionSnapshot().status).toBe('anonymous')
  })
  it('does not resurrect a session when a login completes after logout', async () => {
    const started = deferred(), release = deferred()
    server.use(http.post(`${base}/login`, async () => { started.resolve(); await release.promise; return HttpResponse.json(returnedSession) }))
    const pending = auth.login('user@example.com', 'Test123!')
    await started.promise
    await auth.logout()
    release.resolve()
    await pending
    expect(auth.getSessionSnapshot()).toEqual({ status: 'anonymous', user: null })
  })
  it('does not resurrect a session when startup refresh completes after logout', async () => {
    const started = deferred(), release = deferred()
    server.use(http.post(`${base}/refresh`, async () => { started.resolve(); await release.promise; return HttpResponse.json(returnedSession) }))
    const pending = auth.restoreSession()
    await started.promise
    await auth.logout()
    release.resolve()
    await pending
    expect(auth.getSessionSnapshot()).toEqual({ status: 'anonymous', user: null })
  })
  it('ignores an older refresh when login establishes a newer session', async () => {
    const started = deferred(), release = deferred()
    server.use(http.post(`${base}/refresh`, async () => { started.resolve(); await release.promise; return HttpResponse.json(returnedSession) }))
    const pending = auth.restoreSession()
    await started.promise
    await auth.login('user@example.com', 'Test123!')
    release.resolve()
    await pending
    expect(auth.getSessionSnapshot().user?.id).toBe('ali')
    await api.request('/api/v1/me', 'get', {})
    expect(requests.at(-1)?.headers.get('Authorization')).toBe('Bearer atlas-access-token')
  })
  it.each([
    { data: { accessToken: '', user: { id: 'maya' } } },
    { data: { accessToken: 123, user: { id: 'maya' } } },
    { data: { accessToken: 'token', user: null } },
    { data: { accessToken: 'token', user: { id: 123 } } },
    {},
  ])('rejects malformed login sessions: %j', async payload => {
    server.use(http.post(`${base}/login`, () => HttpResponse.json(payload)))
    await expect(auth.login('user@example.com', 'Test123!')).rejects.toThrow('invalid session')
    expect(auth.getSessionSnapshot().user).toBeNull()
  })
  it('does not accidentally refresh after invalid credentials', async () => {
    server.use(http.post(`${base}/login`, () => HttpResponse.json({ error: { code: 'INVALID_CREDENTIALS', message: 'Incorrect credentials.' } }, { status: 401 })))
    await expect(auth.login('user@example.com', 'wrong')).rejects.toMatchObject({ status: 401 })
    expect(requests).toHaveLength(1)
  })
  it('rejects malformed JSON instead of claiming the reset email was sent', async () => {
    server.use(http.post(`${base}/forgot-password`, () => new HttpResponse('<html>Broken gateway</html>', { status: 200 })))
    await expect(auth.publicAuthRequest('forgot-password', { email: 'user@example.com' })).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })
  it('handles non-JSON server errors and carries retry status', async () => {
    server.use(http.post(`${base}/forgot-password`, () => new HttpResponse('Gateway unavailable', { status: 502 })))
    await expect(auth.publicAuthRequest('forgot-password', { email: 'user@example.com' })).rejects.toMatchObject({ status: 502, code: 'INVALID_RESPONSE' })
  })
  it('sends public auth requests without a bearer token and never puts passwords in URLs', async () => {
    await auth.login('user@example.com', 'Test123!')
    await auth.publicAuthRequest('forgot-password', { email: 'user@example.com' })
    const request = requests.at(-1)!
    expect(request.headers.has('Authorization')).toBe(false)
    expect(fetchInits.at(-1)?.credentials).toBe('include')
    expect(request.url).toBe(`${base}/forgot-password`)
    expect(requests.every(request => !request.url.includes('Test123!'))).toBe(true)
  })
  it('clears the current session after a valid reset and rejects reuse of the same mock token', async () => {
    await auth.login('user@example.com', 'Test123!')
    await auth.publicAuthRequest('reset-password', { token: 'mock-reset-token', password: 'Test123!' })
    expect(auth.getSessionSnapshot()).toEqual({ status: 'anonymous', user: null })
    expect(db.session.active).toBe(false)
    await expect(auth.publicAuthRequest('reset-password', { token: 'mock-reset-token', password: 'Test123!' })).rejects.toMatchObject({ status: 400, code: 'TOKEN_EXPIRED' })
    expect(storageWrite).not.toHaveBeenCalled()
  })
  it('validates passwords on the mock backend, independently of the UI', async () => {
    for (const password of ['abc1!', 'abcdef!', 'abcdef1', 'abc1  ']) {
      await expect(auth.publicAuthRequest('register', { name: 'Maya', email: 'new@example.com', password })).rejects.toMatchObject({ status: 400, fields: { password: expect.any(Array) } })
      await expect(auth.publicAuthRequest('reset-password', { token: 'mock-reset-token', password })).rejects.toMatchObject({ status: 400, fields: { password: expect.any(Array) } })
    }
  })
})
