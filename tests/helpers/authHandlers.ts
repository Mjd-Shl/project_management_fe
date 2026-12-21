import { http, HttpResponse } from 'msw'
import { db } from '../../src/apis/mocks/db'
import { passwordSchema } from '../../src/schemas/auth/authSchema'

// Test-only fixtures for auth endpoints not yet in main's generated contract.
const usedTokens = new Set<string>()
export const pendingAuthHandlers = [
  http.post('*/api/v1/auth/register', async ({ request }) => {
    const values = await request.json() as { name: string; email: string; password: string }
    usedTokens.clear()
    const password = passwordSchema.safeParse(values.password)
    if (!password.success) return HttpResponse.json({ error: { code: 'VALIDATION', message: 'Please correct your password.', fields: { password: password.error.issues[0].message } } }, { status: 400 })
    if (values.email === 'maya@atlasstudio.co') return HttpResponse.json({ error: { code: 'EMAIL_TAKEN', message: 'An account with this email already exists.', fields: { email: 'An account with this email already exists.' } } }, { status: 409 })
    db.members[0] = { ...db.members[0], name: values.name }
    db.session.active = true
    return HttpResponse.json({ data: { accessToken: 'atlas-access-token', user: db.members[0] } }, { status: 201, headers: { 'Set-Cookie': 'taskline_mock_session=active; Path=/; SameSite=Lax' } })
  }),
  http.post('*/api/v1/auth/forgot-password', () => HttpResponse.json({ data: { message: 'If an account exists for this email, a reset link has been sent.' } })),
  http.post('*/api/v1/auth/reset-password', async ({ request }) => {
    const values = await request.json() as { token?: string; password?: string }
    if (values.token !== 'mock-reset-token' || usedTokens.has(values.token)) return HttpResponse.json({ error: { code: 'TOKEN_EXPIRED', message: 'This link has expired or was already used.' } }, { status: 400 })
    if (!passwordSchema.safeParse(values.password).success) return HttpResponse.json({ error: { code: 'VALIDATION', message: 'Please correct your password.', fields: { password: ['Please correct your password.'] } } }, { status: 400 })
    db.session.active = false
    usedTokens.add(values.token)
    return new HttpResponse(null, { status: 204, headers: { 'Set-Cookie': 'taskline_mock_session=; Max-Age=0; Path=/; SameSite=Lax' } })
  }),
]
