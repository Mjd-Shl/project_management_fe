import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { setupServer } from 'msw/node'
import { authHandlers } from '../../src/apis/mocks/resources/auth'
import { pendingAuthHandlers } from '../helpers/authHandlers'
import { resetDb } from '../../src/apis/mocks/db'
import { authSchema, safeReturnPath } from '../../src/schemas/auth/authSchema'
import { createApiClient } from '../../src/apis/client'

const server = setupServer(...pendingAuthHandlers, ...authHandlers)
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())
beforeEach(() => resetDb())
afterEach(() => server.resetHandlers())
const values = { name: 'Maya Haddad', email: 'new@example.com', password: 'Test123!', confirmPassword: 'Test123!' }
const post = (path: string, body: object) => fetch(`http://localhost/api/v1/auth/${path}`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
})

describe('auth validation and redirects', () => {
  it.each(['Test1!', 'Test12!'])('rejects six and seven character new passwords: %s', password => {
    for (const mode of ['signup', 'reset-password'] as const) {
      const parsed = authSchema(mode).safeParse({ ...values, password, confirmPassword: password })
      expect(parsed.success).toBe(false)
      if (!parsed.success) expect(parsed.error.issues).toContainEqual(expect.objectContaining({ path: ['password'], message: 'At least 8 characters.' }))
    }
  })
  it.each(['abc1!', 'abcdef!', 'abcdef1', 'abc1  ', '😀😀1!'])('rejects a new password missing a required rule: %s', password => {
    for (const mode of ['signup', 'reset-password'] as const) {
      const result = authSchema(mode).safeParse({ ...values, password, confirmPassword: password })
      expect(result.success).toBe(false)
      if (!result.success) expect(result.error.issues.some(issue => issue.path[0] === 'password')).toBe(true)
    }
  })
  it('accepts an eight-character password containing a number and special character', () => {
    expect(authSchema('signup').safeParse(values).success).toBe(true)
    expect(authSchema('reset-password').safeParse(values).success).toBe(true)
  })
  it('validates the active form and trims email and name', () => {
    expect(authSchema('signup').parse({ ...values, name: ' Maya ', email: ' new@example.com ' })).toMatchObject({ name: 'Maya', email: 'new@example.com' })
    const parsed = authSchema('signup').safeParse({ ...values, name: '', email: 'invalid', password: 'short' })
    expect(parsed.success).toBe(false)
    if (!parsed.success) expect(parsed.error.issues.map(issue => issue.path[0])).toEqual(expect.arrayContaining(['name', 'email', 'password']))
    expect(authSchema('forgot-password').safeParse({ ...values, password: '', confirmPassword: '' }).success).toBe(true)
    expect(authSchema('login').safeParse({ ...values, name: '', password: 'short' }).success).toBe(true)
  })
  it('places a password mismatch on confirmation', () => {
    const parsed = authSchema('reset-password').safeParse({ ...values, email: '', confirmPassword: 'different' })
    expect(parsed.success).toBe(false)
    if (!parsed.success) expect(parsed.error.issues[0].path).toEqual(['confirmPassword'])
  })
  it('preserves intended internal destinations including task panels and query strings', () => {
    expect(safeReturnPath('/projects/web/tasks/WEB-12?view=list#comments')).toBe('/projects/web/tasks/WEB-12?view=list#comments')
  })
  it.each(['https://evil.example', '//evil.example', '/\\evil.example', '/login?returnTo=/signup', '/signup', '/\nevil', null])('rejects unsafe or looping return destinations: %s', value => {
    expect(safeReturnPath(value)).toBe('/')
  })
})

describe('provisional auth mocks', () => {
  it('returns the API duplicate-email error beside its field', async () => {
    const response = await post('register', { ...values, email: 'maya@atlasstudio.co' })
    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ error: { code: 'EMAIL_TAKEN', fields: { email: 'An account with this email already exists.' } } })
  })
  it('registers and restores a session using a fresh in-memory client', async () => {
    const response = await post('register', values)
    expect(response.status).toBe(201)
    expect(response.headers.get('set-cookie')).toContain('taskline_mock_session=active')
    const freshClient = createApiClient({ baseUrl: 'http://localhost' })
    const restored = await freshClient.request('/api/v1/auth/refresh', 'post', {})
    expect(restored.data.accessToken).toBeTruthy()
    freshClient.setAccessToken(restored.data.accessToken)
    const profile = await freshClient.request('/api/v1/me', 'get', {})
    expect(profile.data.name).toBe(values.name)
  })
  it('gives identical forgot-password responses for existing and unknown email addresses', async () => {
    const existing = await post('forgot-password', { email: 'maya@atlasstudio.co' })
    const unknown = await post('forgot-password', { email: 'unknown@example.com' })
    expect(existing.status).toBe(unknown.status)
    expect(await existing.json()).toEqual(await unknown.json())
  })
  it('rejects expired reset links and clears the session after a valid reset', async () => {
    expect((await post('reset-password', { token: 'expired', password: values.password })).status).toBe(400)
    const response = await post('reset-password', { token: 'mock-reset-token', password: values.password })
    expect(response.status).toBe(204)
    expect(response.headers.get('set-cookie')).toContain('Max-Age=0')
    expect((await post('refresh', {})).status).toBe(401)
  })
})
