// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, useLocation, useNavigate } from 'react-router-dom'
import App from '../src/App'
import { ApiError } from '../src/apis/client'

const session = vi.hoisted(() => ({ current: { status: 'anonymous', user: null }, restoreSession: vi.fn(), login: vi.fn(), signup: vi.fn(), publicAuthRequest: vi.fn() }))
vi.mock('../src/services/authSession', () => ({ useSession: () => session.current, restoreSession: session.restoreSession, login: session.login, signup: session.signup, publicAuthRequest: session.publicAuthRequest }))
vi.mock('../src/pages/ProjectsPage', () => ({ default: () => <p>Protected projects content</p> }))
vi.mock('../src/layout/AppLayout', () => ({ default: () => <Outlet /> }))
function Probe() {
  const location = useLocation()
  const navigate = useNavigate()
  return <><p data-testid="route">{location.pathname + location.search + location.hash}</p><button onClick={() => navigate('/reset-password?token=new-token')}>Open another reset token</button></>
}
function show(path: string) {
  const tree = <MemoryRouter initialEntries={[path]}><App /><Probe /></MemoryRouter>
  const view = render(tree)
  return { ...view, refresh: () => view.rerender(<MemoryRouter initialEntries={[path]}><App /><Probe /></MemoryRouter>), user: userEvent.setup() }
}
beforeEach(() => {
  session.current = { status: 'anonymous', user: null }
  session.restoreSession.mockReset().mockResolvedValue(undefined)
  session.login.mockReset().mockImplementation(async () => { session.current.status = 'authenticated' })
  session.signup.mockReset().mockImplementation(async () => { session.current.status = 'authenticated' })
  session.publicAuthRequest.mockReset().mockResolvedValue(undefined)
})
afterEach(cleanup)

describe('application auth routing', () => {
  it.each([
    '/', '/profile', '/w/atlas-studio', '/w/atlas-studio/projects', '/w/atlas-studio/my-tasks',
    '/w/atlas-studio/members', '/w/atlas-studio/settings', '/projects/web/board',
    '/projects/web/list', '/projects/web/calendar', '/projects/web/expenses', '/projects/web/tasks/WEB-12?view=list#comments',
  ])('protects %s and retains its complete destination', path => {
    show(path)
    expect(screen.getByTestId('route').textContent).toBe(`/login?returnTo=${encodeURIComponent(path)}`)
    expect(screen.getByRole('form', { name: 'Log in to Taskline' })).toBeTruthy()
    expect(screen.queryByText('Protected projects content')).toBeNull()
  })
  it('shows restoration feedback without exposing protected content or flashing login', () => {
    session.current.status = 'loading'
    const view = show('/w/atlas-studio/projects')
    expect(screen.getByRole('status').textContent).toContain('Restoring your session')
    expect(screen.queryByRole('form')).toBeNull()
    expect(screen.queryByText('Protected projects content')).toBeNull()
    session.current.status = 'authenticated'
    view.refresh()
    expect(screen.getByText('Protected projects content')).toBeTruthy()
    expect(screen.getByTestId('route').textContent).toBe('/w/atlas-studio/projects')
  })
  it('allows retry after a restoration failure', async () => {
    session.current.status = 'error'
    const { user } = show('/profile')
    expect(screen.getByText('Could not restore your session. Check your connection and try again.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(session.restoreSession).toHaveBeenCalledTimes(2)
  })
  it('returns to the protected page after login', async () => {
    const { user } = show('/w/atlas-studio/projects?archived=true#projects')
    await user.type(screen.getByLabelText('Email'), 'user@example.com')
    await user.type(screen.getByLabelText('Password'), 'Test123!')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByText('Protected projects content')).toBeTruthy()
    expect(screen.getByTestId('route').textContent).toBe('/w/atlas-studio/projects?archived=true#projects')
  })
  it('returns to the protected page after choosing signup instead', async () => {
    const { user } = show('/profile')
    await user.click(screen.getByRole('link', { name: 'Create an account' }))
    await user.type(screen.getByLabelText('Full name'), 'Maya')
    await user.type(screen.getByLabelText('Work email'), 'new@example.com')
    await user.type(screen.getByLabelText('Password'), 'Test123!')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByTestId('route')).toBeTruthy()
    await waitFor(() => expect(screen.getByTestId('route').textContent).toBe('/profile'))
  })
  it('redirects an expired live session back to login with its destination', () => {
    session.current.status = 'authenticated'
    const view = show('/w/atlas-studio/projects')
    expect(screen.getByText('Protected projects content')).toBeTruthy()
    session.current.status = 'anonymous'
    view.refresh()
    expect(screen.getByTestId('route').textContent).toBe('/login?returnTo=%2Fw%2Fatlas-studio%2Fprojects')
    expect(screen.queryByText('Protected projects content')).toBeNull()
  })
  it('does not leak validation errors or password visibility between pages', async () => {
    const { user } = show('/login')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByText('Enter your password.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Show password' }))
    await user.click(screen.getByRole('link', { name: 'Create an account' }))
    expect(screen.queryByText('Enter your password.')).toBeNull()
    expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('')
    expect(screen.getByLabelText('Password').getAttribute('type')).toBe('password')
    expect(document.title).toBe('Create your account · Taskline')
  })
  it('resets an expired-link screen when another token is opened', async () => {
    session.publicAuthRequest.mockRejectedValueOnce(new ApiError(400, { code: 'TOKEN_EXPIRED', message: 'Expired.' }))
    const { user } = show('/reset-password?token=expired')
    await user.type(screen.getByLabelText('New password'), 'Test123!')
    await user.type(screen.getByLabelText('Confirm new password'), 'Test123!')
    await user.click(screen.getByRole('button', { name: 'Set new password' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Open another reset token' }))
    expect(screen.queryByRole('alert')).toBeNull()
    expect((screen.getByLabelText('New password') as HTMLInputElement).value).toBe('')
    expect(screen.getByRole('button', { name: 'Set new password' })).toBeTruthy()
  })
})
