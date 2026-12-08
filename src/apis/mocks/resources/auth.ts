import { z } from 'zod'
import { db } from '../db'
import { passwordSchema } from '../../../services/authSchema'
import { http, HttpResponse } from 'msw'
import { body, endpoint, MockError, ok, refuse } from '../helpers'
const credentials = z.object({ email: z.email(), password: z.string().min(1) })
const user = () => { const member = db.members.find(item => item.id === db.session.userId) ?? db.members[0]; return { ...member, email: member.id === 'ali' ? 'ali@atlas.studio' : `${member.id}@atlas.studio` } }
const session = () => ({ accessToken: 'atlas-access-token', user: user() })
const cookieName = 'taskline_mock_session'
function sessionResponse(status = 200) {
  return HttpResponse.json({ data: session() }, { status, headers: { 'Set-Cookie': `${cookieName}=active; Path=/; SameSite=Lax` } })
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
    return ok({ accessToken: session().accessToken })
  }, false),
  endpoint('post', '/api/v1/auth/logout', () => {
    db.session.active = false
    return HttpResponse.json({ data: { message: 'Logged out successfully' } }, { headers: { 'Set-Cookie': `${cookieName}=; Max-Age=0; Path=/; SameSite=Lax` } })
  }, false),
  endpoint('get', '/api/v1/me', () => ok(user())),
]

// Public auth mocks. Forgot/reset remain prototypes pending TL-118.
export const pendingAuthHandlers = [
  http.post('*/api/v1/auth/register', async ({ request }) => {
    try {
      const values = await body(request, z.object({ name: z.string().trim().min(1), email: z.email(), password: passwordSchema }))
      if (values.email.toLowerCase() === 'maya@atlasstudio.co') throw new MockError(409, 'EMAIL_TAKEN', 'An account with this email already exists.', { email: ['An account with this email already exists.'] })
      db.members[0] = { ...db.members[0], name: values.name }
      db.session.active = true
      return sessionResponse(201)
    } catch (error) {
      if (!(error instanceof MockError)) throw error
      const fields = error.fields && Object.fromEntries(Object.entries(error.fields).map(([key, messages]) => [key, messages[0]]))
      return HttpResponse.json({ error: { code: error.code, message: error.message, fields } }, { status: error.status })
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
