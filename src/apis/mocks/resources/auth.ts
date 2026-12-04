import { z } from 'zod'
import { db } from '../db'
import { passwordSchema } from '../../../services/authSchema'
import { http, HttpResponse } from 'msw'
import { body, endpoint, MockError, ok, refuse } from '../helpers'
const credentials = z.object({ email: z.email(), password: z.string().min(1) })
const session = () => ({ accessToken: 'atlas-access-token', user: db.members[0] })
const cookieName = 'taskline_mock_session'
function sessionResponse() {
  return HttpResponse.json({ data: session() }, { headers: { 'Set-Cookie': `${cookieName}=active; Path=/; SameSite=Lax` } })
}
export const authHandlers = [
  endpoint('post', '/api/v1/auth/login', async ({ request }) => {
    await body(request, credentials)
    db.session.active = true
    return sessionResponse()
  }, false),
  endpoint('post', '/api/v1/auth/refresh', ({ cookies }) => {
    if (typeof document !== 'undefined') db.session.active = cookies[cookieName] === 'active'
    if (!db.session.active) refuse(401, 'UNAUTHORIZED', 'Please sign in again.')
    return ok(session())
  }, false),
  endpoint('post', '/api/v1/auth/logout', () => {
    db.session.active = false
    return new HttpResponse(null, { status: 204, headers: { 'Set-Cookie': `${cookieName}=; Max-Age=0; Path=/; SameSite=Lax` } })
  }, false),
  endpoint('get', '/api/v1/auth/me', () => ok(db.members[0])),
]

// Provisional TL-107 / TL-118 handlers, outside generated-contract coverage.
export const pendingAuthHandlers = [
  http.post('*/api/v1/auth/register', async ({ request }) => {
    try {
      const values = await body(request, z.object({ name: z.string().trim().min(1), email: z.email(), password: passwordSchema }))
      if (values.email.toLowerCase() === 'maya@atlasstudio.co') throw new MockError(409, 'EMAIL_TAKEN', 'An account with this email already exists.', { email: ['An account with this email already exists.'] })
      db.members[0] = { ...db.members[0], name: values.name }
      db.session.active = true
      return sessionResponse()
    } catch (error) {
      if (!(error instanceof MockError)) throw error
      return HttpResponse.json({ error: { code: error.code, message: error.message, fields: error.fields } }, { status: error.status })
    }
  }),
  http.post('*/api/v1/auth/forgot-password', () => ok({ message: 'If an account exists for this email, a reset link has been sent.' })),
  http.post('*/api/v1/auth/reset-password', async ({ request }) => {
    const values = await request.json() as { token?: string; password?: string }
    if (values.token !== 'mock-reset-token' || db.session.usedResetTokens.includes(values.token)) return HttpResponse.json({ error: { code: 'TOKEN_EXPIRED', message: 'This link has expired or was already used.' } }, { status: 400 })
    const password = passwordSchema.safeParse(values.password)
    if (!password.success) return HttpResponse.json({ error: { code: 'VALIDATION', message: 'Please correct your password.', fields: { password: password.error.issues.map(issue => issue.message) } } }, { status: 400 })
    db.session.active = false
    db.session.usedResetTokens.push(values.token)
    return new HttpResponse(null, { status: 204, headers: { 'Set-Cookie': `${cookieName}=; Max-Age=0; Path=/; SameSite=Lax` } })
  }),
]
