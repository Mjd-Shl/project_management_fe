// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import type { ReactElement } from 'react'
import axe from 'axe-core'
import { ApiError } from '../../src/apis/client'
import LoginPage from '../../src/pages/auth/LoginPage'
import SignupPage from '../../src/pages/auth/SignupPage'
import ForgotPasswordPage from '../../src/pages/auth/ForgotPasswordPage'
import ResetPasswordPage from '../../src/pages/auth/ResetPasswordPage'

const session = vi.hoisted(() => ({
  current: { status: 'anonymous', user: null },
  login: vi.fn(), signup: vi.fn(), publicAuthRequest: vi.fn(),
}))
vi.mock('../../src/services/auth/authSession', () => ({
  useSession: () => session.current,
  login: session.login, signup: session.signup, publicAuthRequest: session.publicAuthRequest,
}))

function Destination() { const location = useLocation(); return <p data-testid="destination">{location.pathname + location.search + location.hash}</p> }
function show(page: ReactElement, path: string) {
  const user = userEvent.setup()
  const rendered = render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/login" element={page} /><Route path="/signup" element={page} />
    <Route path="/forgot-password" element={page} /><Route path="/reset-password" element={page} />
    <Route path="*" element={<Destination />} />
  </Routes></MemoryRouter>)
  return { user, ...rendered }
}
beforeEach(() => {
  session.current = { status: 'anonymous', user: null }
  session.login.mockReset().mockResolvedValue(undefined)
  session.signup.mockReset().mockResolvedValue(undefined)
  session.publicAuthRequest.mockReset().mockResolvedValue(undefined)
  document.documentElement.lang = 'en'
})
afterEach(cleanup)

async function fillSignup(user: ReturnType<typeof userEvent.setup>, email = 'new@example.com', password = 'Test123!') {
  await user.type(screen.getByLabelText('Full name'), 'Maya Haddad')
  await user.type(screen.getByLabelText('Work email'), email)
  await user.type(screen.getByLabelText('Password'), password)
}

describe('login form and navigation', () => {
  it('shows required errors, focuses email, and makes no API call on empty submit', async () => {
    const { user } = show(<LoginPage />, '/login')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByText('Enter a valid email address.')).toBeTruthy()
    expect(screen.getByText('Enter your password.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Email')))
    expect(session.login).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Email').getAttribute('aria-invalid')).toBe('true')
  })
  it('rejects malformed email and allows retry after correction', async () => {
    const { user } = show(<LoginPage />, '/login')
    await user.type(screen.getByLabelText('Email'), 'invalid')
    await user.type(screen.getByLabelText('Password'), 'legacy')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByText('Enter a valid email address.')).toBeTruthy()
    await user.clear(screen.getByLabelText('Email'))
    await user.type(screen.getByLabelText('Email'), '  user@example.com  ')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    await waitFor(() => expect(session.login).toHaveBeenCalledWith('user@example.com', 'legacy'))
  })
  it('returns to the requested task, preserving query and hash', async () => {
    const target = '/projects/web/tasks/WEB-12?view=list#comments'
    const { user } = show(<LoginPage />, `/login?returnTo=${encodeURIComponent(target)}`)
    await user.type(screen.getByLabelText('Email'), 'user@example.com')
    await user.type(screen.getByLabelText('Password'), '  Legacy1!  ')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect((await screen.findByTestId('destination')).textContent).toBe(target)
    expect(session.login).toHaveBeenCalledWith('user@example.com', '  Legacy1!  ')
  })
  it.each(['https://evil.example', '//evil.example', '/login'])('rejects an unsafe or looping returnTo: %s', async target => {
    const { user } = show(<LoginPage />, `/login?returnTo=${encodeURIComponent(target)}`)
    await user.type(screen.getByLabelText('Email'), 'user@example.com')
    await user.type(screen.getByLabelText('Password'), 'demo')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect((await screen.findByTestId('destination')).textContent).toBe('/')
  })
  it('preserves returnTo in signup and forgot-password links', () => {
    const path = '/w/atlas-studio/members'
    show(<LoginPage />, `/login?returnTo=${encodeURIComponent(path)}`)
    expect(screen.getByRole('link', { name: 'Create an account' }).getAttribute('href')).toContain(encodeURIComponent(path))
    expect(screen.getByRole('link', { name: 'Forgot password?' }).getAttribute('href')).toContain(encodeURIComponent(path))
  })
  it('redirects an authenticated user, but keeps the preview available', () => {
    session.current.status = 'authenticated'
    const view = show(<LoginPage />, '/login?returnTo=%2Fprofile')
    expect(screen.getByTestId('destination').textContent).toBe('/profile')
    view.unmount()
    show(<LoginPage preview />, '/login')
    expect(screen.getByRole('form', { name: 'Log in to Taskline' })).toBeTruthy()
  })
  it('supports keyboard order and password visibility without submitting', async () => {
    const { user } = show(<LoginPage />, '/login')
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Log in to Taskline' }))
    await user.tab()
    expect(document.activeElement).toBe(screen.getByLabelText('Email'))
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Forgot password?' }))
    await user.tab()
    expect(document.activeElement).toBe(screen.getByLabelText('Password'))
    await user.type(screen.getByLabelText('Password'), 'hidden')
    await user.tab()
    await user.keyboard('{Enter}')
    expect(screen.getByLabelText('Password').getAttribute('type')).toBe('text')
    expect(screen.getByRole('button', { name: 'Hide password' }).getAttribute('aria-pressed')).toBe('true')
    expect(session.login).not.toHaveBeenCalled()
  })
  it('submits with Enter and disables duplicate clicks while waiting', async () => {
    let resolve!: () => void
    session.login.mockImplementation(() => new Promise<void>(done => { resolve = done }))
    const { user } = show(<LoginPage />, '/login')
    await user.type(screen.getByLabelText('Email'), 'user@example.com')
    await user.type(screen.getByLabelText('Password'), 'demo{Enter}')
    const loading = await screen.findByRole('button', { name: 'Loading...' })
    expect(loading.hasAttribute('disabled')).toBe(true)
    expect(screen.getByRole('form').getAttribute('aria-busy')).toBe('true')
    await user.click(loading)
    expect(session.login).toHaveBeenCalledTimes(1)
    resolve()
    await screen.findByTestId('destination')
  })
  it.each([
    new ApiError(401, { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' }),
    new TypeError('Failed to fetch'),
    new ApiError(429, { code: 'RATE_LIMITED', message: 'Too many attempts. Try again later.' }),
    new ApiError(503, { code: 'UNAVAILABLE', message: 'Please try again later.' }),
  ])('announces a failed login and allows retry: %s', async error => {
    session.login.mockRejectedValueOnce(error)
    const { user } = show(<LoginPage />, '/login')
    await user.type(screen.getByLabelText('Email'), 'user@example.com')
    await user.type(screen.getByLabelText('Password'), 'demo')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect((await screen.findByRole('alert')).textContent).toBe(error.message)
    expect(screen.getByLabelText('Password').getAttribute('type')).toBe('password')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    await screen.findByTestId('destination')
  })
  it('places server errors at their field and focuses the first', async () => {
    session.login.mockRejectedValueOnce(new ApiError(400, { code: 'VALIDATION', message: 'Invalid input.', fields: { email: ['Email is blocked.'], password: ['Password rejected.'] } }))
    const { user } = show(<LoginPage />, '/login')
    await user.type(screen.getByLabelText('Email'), 'user@example.com')
    await user.type(screen.getByLabelText('Password'), 'demo')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByText('Email is blocked.')).toBeTruthy()
    expect(screen.getByText('Password rejected.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Email')))
  })
  it('renders server error markup as text rather than executable HTML', async () => {
    const message = '<img src=x onerror="alert(1)">'
    session.login.mockRejectedValueOnce(new Error(message))
    const { user } = show(<LoginPage />, '/login')
    await user.type(screen.getByLabelText('Email'), 'user@example.com')
    await user.type(screen.getByLabelText('Password'), 'demo')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBe(message)
    expect(alert.querySelector('img')).toBeNull()
  })
})

describe('signup form', () => {
  it('shows the complete real API string field errors and allows email correction', async () => {
    session.signup.mockRejectedValueOnce(new ApiError(409, { code: 'EMAIL_TAKEN', message: 'Validation failed', fields: { email: 'Email already exists', password: 'Password rejected' } }))
    const { user } = show(<SignupPage />, '/signup')
    await fillSignup(user, 'maya@atlasstudio.co')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('Email already exists')).toBeTruthy()
    expect(screen.getByText('Password rejected')).toBeTruthy()
    expect(screen.getByLabelText('Work email').getAttribute('aria-invalid')).toBe('true')
    await user.clear(screen.getByLabelText('Work email'))
    await user.type(screen.getByLabelText('Work email'), 'new@example.com')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    await screen.findByTestId('destination')
    expect(session.signup).toHaveBeenLastCalledWith('Maya Haddad', 'new@example.com', 'Test123!')
  })
  it.each(['a1!', 'abcdef!', 'abcdef1', 'abc1  '])('blocks weak passwords: %s', async password => {
    const { user } = show(<SignupPage />, '/signup')
    await fillSignup(user, 'new@example.com', password)
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(session.signup).not.toHaveBeenCalled()
  })
  it('validates required name and a 100-character limit', async () => {
    const { user } = show(<SignupPage />, '/signup')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('Enter your full name.')).toBeTruthy()
    await user.type(screen.getByLabelText('Full name'), 'x'.repeat(101))
    expect(await screen.findByText('Use 100 characters or fewer.')).toBeTruthy()
    expect(session.signup).not.toHaveBeenCalled()
  })
  it('shows all three live rules and associates them with the password', async () => {
    const { user } = show(<SignupPage />, '/signup')
    const field = screen.getByLabelText('Password')
    expect(field.getAttribute('aria-describedby')).toContain('signup-rules')
    await user.type(field, 'Test123!')
    expect(screen.getAllByText('Met:').length).toBe(3)
    expect(session.signup).not.toHaveBeenCalled()
  })
  it('keeps password rules and validation errors both associated with the field', async () => {
    const { user } = show(<SignupPage />, '/signup')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    const error = await screen.findByText('At least 8 characters.')
    expect(screen.getByLabelText('Password').getAttribute('aria-describedby')?.split(' ')).toEqual(['signup-rules', error.id])
    expect(error.getAttribute('role')).toBe('alert')
  })
  it('maps duplicate-email responses to email and supports correction', async () => {
    session.signup.mockRejectedValueOnce(new ApiError(409, { code: 'EMAIL_TAKEN', message: 'An account with this email already exists.' }))
    const { user } = show(<SignupPage />, '/signup')
    await fillSignup(user, 'maya@atlasstudio.co')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('An account with this email already exists.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Work email')))
    expect(screen.getByLabelText('Work email').getAttribute('aria-invalid')).toBe('true')
    await user.clear(screen.getByLabelText('Work email'))
    await user.type(screen.getByLabelText('Work email'), 'other@example.com')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    await screen.findByTestId('destination')
    expect(session.signup).toHaveBeenLastCalledWith('Maya Haddad', 'other@example.com', 'Test123!')
  })
  it('maps the server fullName alias without attaching errors to unrelated fields', async () => {
    session.signup.mockRejectedValueOnce(new ApiError(400, { code: 'VALIDATION', message: 'Invalid name.', fields: { fullName: ['Choose another name.'] } }))
    const { user } = show(<SignupPage />, '/signup')
    await fillSignup(user)
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('Choose another name.')).toBeTruthy()
    expect(screen.getByLabelText('Full name').getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByLabelText('Work email').getAttribute('aria-invalid')).toBe('false')
  })
  it('shows unknown server fields as a form-level error', async () => {
    session.signup.mockRejectedValueOnce(new ApiError(400, { code: 'VALIDATION', message: 'Registration is unavailable.', fields: { organization: ['Restricted.'] } }))
    const { user } = show(<SignupPage />, '/signup')
    await fillSignup(user)
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Registration is unavailable.')
  })
})

describe('forgot-password form', () => {
  it.each(['existing@example.com', 'unknown@example.com'])('uses the same confirmation for %s', async email => {
    const { user } = show(<ForgotPasswordPage />, '/forgot-password')
    await user.type(screen.getByLabelText('Email'), email)
    await user.click(screen.getByRole('button', { name: 'Send reset link' }))
    expect((await screen.findByRole('status')).textContent).toBe('Check your inbox. If an account exists for this email, we’ve sent a link to reset the password. It expires in 1 hour.')
    expect(session.publicAuthRequest).toHaveBeenCalledWith('forgot-password', { email })
  })
  it('hides account-not-found responses including field details', async () => {
    session.publicAuthRequest.mockRejectedValueOnce(new ApiError(404, { code: 'USER_NOT_FOUND', message: 'No account.', fields: { email: ['No account.'] } }))
    const { user } = show(<ForgotPasswordPage />, '/forgot-password')
    await user.type(screen.getByLabelText('Email'), 'unknown@example.com')
    await user.click(screen.getByRole('button', { name: 'Send reset link' }))
    expect(await screen.findByRole('status')).toBeTruthy()
    expect(screen.queryByText('No account.')).toBeNull()
  })
  it('validates email and displays network failures without a false success', async () => {
    const { user } = show(<ForgotPasswordPage />, '/forgot-password')
    await user.click(screen.getByRole('button', { name: 'Send reset link' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(session.publicAuthRequest).not.toHaveBeenCalled()
    session.publicAuthRequest.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await user.type(screen.getByLabelText('Email'), 'user@example.com')
    await user.click(screen.getByRole('button', { name: 'Send reset link' }))
    expect(await screen.findByText('Failed to fetch')).toBeTruthy()
    expect(screen.queryByRole('status')).toBeNull()
  })
})

describe('reset-password form', () => {
  it.each(['/reset-password', '/reset-password?token=', '/reset-password?token=%20'])('has no submit control without a token: %s', path => {
    show(<ResetPasswordPage />, path)
    expect(screen.getByRole('alert').textContent).toContain('expired')
    expect(screen.queryByRole('button', { name: 'Set new password' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Send a new link' }).getAttribute('href')).toBe('/forgot-password')
  })
  it('focuses mismatching confirmation and never sends the invalid reset', async () => {
    const { user } = show(<ResetPasswordPage />, '/reset-password?token=mock-reset-token')
    await user.type(screen.getByLabelText('New password'), 'Test123!')
    await user.type(screen.getByLabelText('Confirm new password'), 'Test2!')
    await user.click(screen.getByRole('button', { name: 'Set new password' }))
    expect(await screen.findByText('Passwords must match.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Confirm new password')))
    expect(session.publicAuthRequest).not.toHaveBeenCalled()
  })
  it('toggles each password independently without submitting', async () => {
    const { user } = show(<ResetPasswordPage />, '/reset-password?token=mock-reset-token')
    await user.click(screen.getByRole('button', { name: 'Show new password' }))
    expect(screen.getByLabelText('New password').getAttribute('type')).toBe('text')
    expect(screen.getByLabelText('Confirm new password').getAttribute('type')).toBe('password')
    await user.click(screen.getByRole('button', { name: 'Show confirmation password' }))
    expect(screen.getByLabelText('Confirm new password').getAttribute('type')).toBe('text')
    expect(session.publicAuthRequest).not.toHaveBeenCalled()
  })
  it.each(['TOKEN_EXPIRED', 'TOKEN_USED', 'INVALID_LINK'])('replaces the form when the server reports %s', async code => {
    session.publicAuthRequest.mockRejectedValueOnce(new ApiError(400, { code, message: 'Invalid reset token.' }))
    const { user } = show(<ResetPasswordPage />, '/reset-password?token=expired')
    await user.type(screen.getByLabelText('New password'), 'Test123!')
    await user.type(screen.getByLabelText('Confirm new password'), 'Test123!')
    await user.click(screen.getByRole('button', { name: 'Set new password' }))
    expect((await screen.findByRole('alert')).textContent).toContain('expired')
    expect(screen.queryByRole('button', { name: 'Set new password' })).toBeNull()
  })
  it('sends only token and new password and replaces the form after success', async () => {
    const { user } = show(<ResetPasswordPage />, '/reset-password?token=mock-reset-token')
    await user.type(screen.getByLabelText('New password'), 'Test123!')
    await user.type(screen.getByLabelText('Confirm new password'), 'Test123!')
    await user.click(screen.getByRole('button', { name: 'Set new password' }))
    expect((await screen.findByRole('status')).textContent).toContain('Your password has been reset.')
    expect(session.publicAuthRequest).toHaveBeenCalledWith('reset-password', { token: 'mock-reset-token', password: 'Test123!' })
    expect(screen.queryByLabelText('New password')).toBeNull()
    expect(screen.getByRole('link', { name: 'Back to log in' }).getAttribute('href')).toBe('/login')
  })
})

describe('checklist public-form request lifecycle', () => {
  const cases = [
    { name: 'signup', page: <SignupPage />, path: '/signup', button: 'Create account' },
    { name: 'forgot password', page: <ForgotPasswordPage />, path: '/forgot-password', button: 'Send reset link' },
    { name: 'reset password', page: <ResetPasswordPage />, path: '/reset-password?token=mock-reset-token', button: 'Set new password' },
  ]
  async function fill(name: string, user: ReturnType<typeof userEvent.setup>) {
    if (name === 'signup') await fillSignup(user)
    else if (name === 'forgot password') await user.type(screen.getByLabelText('Email'), 'qa@example.com')
    else {
      await user.type(screen.getByLabelText('New password'), 'Test123!')
      await user.type(screen.getByLabelText('Confirm new password'), 'Test123!')
    }
  }
  it.each(cases)('$name suppresses duplicate click and Enter submissions while slow', async ({ name, page, path, button }) => {
    let release!: () => void
    const request = name === 'signup' ? session.signup : session.publicAuthRequest
    request.mockImplementationOnce(() => new Promise<void>(resolve => { release = resolve }))
    const { user } = show(page, path)
    await fill(name, user)
    await user.click(screen.getByRole('button', { name: button }))
    const loading = await screen.findByRole('button', { name: 'Loading...' })
    expect(loading.hasAttribute('disabled')).toBe(true)
    await user.click(loading)
    await user.keyboard('{Enter}')
    expect(request).toHaveBeenCalledTimes(1)
    release()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Loading...' })).toBeNull())
  })
  it.each(cases)('$name terminates loading on timeout rejection and supports retry', async ({ name, page, path, button }) => {
    const request = name === 'signup' ? session.signup : session.publicAuthRequest
    request.mockRejectedValueOnce(new DOMException('Request timed out.', 'TimeoutError'))
    const { user } = show(page, path)
    await fill(name, user)
    await user.click(screen.getByRole('button', { name: button }))
    // DOMException is not an Error instance in jsdom; the current mapper uses its safe fallback.
    const message = 'Something went wrong. Please try again.'
    expect(await screen.findByText(message)).toBeTruthy()
    expect(screen.getByRole('button', { name: button }).hasAttribute('disabled')).toBe(false)
    await user.click(screen.getByRole('button', { name: button }))
    await waitFor(() => expect(screen.queryByText(message)).toBeNull())
    expect(request).toHaveBeenCalledTimes(2)
  })
})

describe('automated accessibility checks (DOM only)', () => {
  it('checks the signup validation-error state', async () => {
    const { user, container } = show(<SignupPage />, '/signup')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    await screen.findByText('Enter your full name.')
    const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
    expect(results.violations.map(issue => issue.id)).toEqual([])
  })
  it.each([
    { name: 'login', page: <LoginPage />, path: '/login' },
    { name: 'signup', page: <SignupPage />, path: '/signup' },
    { name: 'forgot password', page: <ForgotPasswordPage />, path: '/forgot-password' },
    { name: 'reset password', page: <ResetPasswordPage />, path: '/reset-password?token=mock-reset-token' },
    { name: 'expired reset', page: <ResetPasswordPage />, path: '/reset-password' },
  ])('checks $name labels, landmarks, ARIA and semantics', async ({ page, path }) => {
    const { container } = show(page, path)
    const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
    expect(results.violations.map(issue => ({ id: issue.id, impact: issue.impact, nodes: issue.nodes.map(node => node.target) }))).toEqual([])
    expect(document.title).toContain('Taskline')
  })
})
