import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { setupServer } from 'msw/node'
import { authHandlers, pendingAuthHandlers } from '../src/apis/mocks/resources/auth'
import { db, resetDb } from '../src/apis/mocks/db'
import { forgotPasswordSchema, loginSchema, passwordSchema, resetPasswordSchema, safeReturnPath, signupSchema } from '../src/services/authSchema'

const server = setupServer(...pendingAuthHandlers, ...authHandlers)
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())
beforeEach(() => resetDb())
afterEach(() => server.resetHandlers())
const post = (action: string, body: object) => fetch(`http://localhost/api/v1/auth/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

describe('TL108 additional schema boundaries', () => {
  it.each(['', ' ', 'user', 'user@', 'user@example', 'a b@example.com', 'a@exa mple.com', '<x>@example.com', 'ü@example.com'])('rejects invalid email %j in every email form', email => {
    expect(loginSchema.safeParse({ email, password: 'x' }).success).toBe(false)
    expect(signupSchema.safeParse({ name: 'User', email, password: 'Test123!' }).success).toBe(false)
    expect(forgotPasswordSchema.safeParse({ email }).success).toBe(false)
  })
  it.each([' USER@EXAMPLE.COM ', '\tuser@example.com\n', 'user+tag@example.com'])('accepts and trims email %j without changing case policy', email => {
    expect(loginSchema.parse({ email, password: ' x ' })).toEqual({ email: email.trim(), password: ' x ' })
  })
  it.each([null, undefined, 42, {}, []])('rejects unexpected auth input types %j', value => {
    for (const schema of [loginSchema, signupSchema, forgotPasswordSchema, resetPasswordSchema]) expect(schema.safeParse(value).success).toBe(false)
    expect(passwordSchema.safeParse(value).success).toBe(false)
  })
  it.each(['Test123!', ' a123!  ', '\u65e5\u672c\u8a9e\u6587\u5b57\u52171!', '\u{1f600}'.repeat(6) + '1!', 'a'.repeat(10000) + '1!'])('accepts supported password boundary %j', password => {
    expect(passwordSchema.safeParse(password).success).toBe(true)
  })
  it('does not impose a new maximum on existing-account login passwords', () => {
    expect(loginSchema.safeParse({ email: 'a@example.com', password: 'x'.repeat(10000) }).success).toBe(true)
  })
  it('documents that current schemas define no email length maximum', () => {
    expect(loginSchema.safeParse({ email: 'a'.repeat(256) + '@example.com', password: 'x' }).success).toBe(true)
  })
  it.each(['', ' ', 'a'.repeat(101)])('rejects invalid full name %j', name => {
    expect(signupSchema.safeParse({ name, email: 'a@example.com', password: 'Test123!' }).success).toBe(false)
  })
  it('accepts a Unicode name at the existing maximum', () => {
    expect(signupSchema.safeParse({ name: '文'.repeat(100), email: 'a@example.com', password: 'Test123!' }).success).toBe(true)
  })
  it('associates empty confirmation with confirmPassword', () => {
    const result = resetPasswordSchema.safeParse({ password: 'Test123!', confirmPassword: '' })
    expect(result.success).toBe(false)
    if (!result.success) expect(result.error.issues[0].path).toEqual(['confirmPassword'])
  })
  it.each(['%2F%2Fevil.example', 'javascript:alert(1)', 'data:text/html,test', '/\\evil.example', '//evil.example', '/login#loop', '/reset-password?token=x', '/\u0000bad'])('rejects external, encoded or looping returnTo %j', value => {
    expect(safeReturnPath(value)).toBe('/')
  })
})

describe('TL108 existing mock capability characterization', () => {
  it.each([
    ['maya@atlasstudio.co', 'wrong'], ['unknown@example.com', 'Test123!'], ['unknown@example.com', 'wrong'], ['UPPER@EXAMPLE.COM', ' '],
  ])('documents permissive mock credentials for %s', async (email, password) => {
    const response = await post('login', { email, password })
    expect(response.status).toBe(200)
    expect((await response.json()).data.user.id).toBe('ali')
  })
  it('documents opaque token format rather than claiming JWT verification', async () => {
    const response = await post('login', { email: 'a@example.com', password: 'x' })
    const token = (await response.json()).data.accessToken
    expect(token.split('.')).toHaveLength(1)
    expect(response.headers.get('set-cookie')).not.toContain(token)
    expect(response.headers.get('set-cookie')).not.toContain('HttpOnly')
  })
  it('rejects uppercase duplicate email according to existing duplicate policy', async () => {
    expect((await post('register', { name: 'User', email: 'MAYA@ATLASSTUDIO.CO', password: 'Test123!' })).status).toBe(409)
  })
  it('documents that arbitrary new-email registrations are not retained as accounts', async () => {
    const payload = { name: 'QA User', email: 'qa@example.com', password: 'Test123!' }
    expect((await post('register', payload)).status).toBe(201)
    expect((await post('register', payload)).status).toBe(201)
    expect(db.members).toHaveLength(3)
  })
  it.each(['', 'invalid', 'mock-reset-tokeN', 'mock-reset-token.modified', 'expired', 'null'])('rejects reset token %j without consuming a valid token', async token => {
    expect((await post('reset-password', { token, password: 'Test123!' })).status).toBe(400)
    expect(db.session.usedResetTokens).toEqual([])
  })
  it('rejects missing reset token', async () => {
    expect((await post('reset-password', { password: 'Test123!' })).status).toBe(400)
  })
  it('enforces reset single use within one mock lifetime', async () => {
    expect((await post('reset-password', { token: 'mock-reset-token', password: 'Test123!' })).status).toBe(204)
    expect((await post('reset-password', { token: 'mock-reset-token', password: 'Test123!' })).status).toBe(400)
  })
  it('documents reset consumption is lost when mock database restarts', async () => {
    await post('reset-password', { token: 'mock-reset-token', password: 'Test123!' })
    resetDb()
    expect((await post('reset-password', { token: 'mock-reset-token', password: 'Test123!' })).status).toBe(204)
  })
  it('successful logout invalidates mock refresh and repeated logout is safe', async () => {
    await post('login', { email: 'a@example.com', password: 'x' })
    expect((await post('logout', {})).status).toBe(200)
    expect((await post('refresh', {})).status).toBe(401)
    expect((await post('logout', {})).status).toBe(200)
  })
})
