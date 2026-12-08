// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import App from '../src/App'
import { createDesignWorkspace } from '../src/apis/mocks/designData'
import { findInvitation, getWorkspace, resetWorkspace, updateWorkspace } from '../src/services/workspaceStore'
import { ApiError } from '../src/apis/client'
import { applyAuthError } from '../src/services/authErrors'

const auth = vi.hoisted(() => ({ status: 'anonymous', email: 'maya@atlasstudio.co' as string | undefined, login: vi.fn(), signup: vi.fn(), restoreSession: vi.fn(), logout: vi.fn(), publicAuthRequest: vi.fn() }))
vi.mock('../src/services/authSession', () => ({
  useSession: () => ({ status: auth.status, user: auth.status === 'authenticated' ? { id: 'mh', name: 'Maya Haddad', email: auth.email } : null }),
  login: auth.login, signup: auth.signup, restoreSession: auth.restoreSession, logout: auth.logout, publicAuthRequest: auth.publicAuthRequest,
}))
function Probe() {
  const location = useLocation(), navigate = useNavigate()
  return <><output data-testid="qa-route">{location.pathname + location.search + location.hash}</output><button onClick={() => navigate(-1)}>QA Back</button><button onClick={() => navigate(1)}>QA Forward</button></>
}
function show(path: string) { return { user: userEvent.setup(), ...render(<MemoryRouter initialEntries={[path]}><App /><Probe /></MemoryRouter>) } }
beforeEach(() => {
  vi.stubEnv('VITE_USE_MOCKS', 'true')
  resetWorkspace(createDesignWorkspace())
  auth.status = 'anonymous'
  auth.email = 'maya@atlasstudio.co'
  auth.login.mockReset().mockImplementation(async () => { auth.status = 'authenticated' })
  auth.signup.mockReset().mockResolvedValue(undefined)
  auth.restoreSession.mockReset().mockResolvedValue(undefined)
  auth.logout.mockReset().mockResolvedValue(undefined)
  auth.publicAuthRequest.mockReset().mockResolvedValue(undefined)
  if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {}
})
afterEach(() => { cleanup(); resetWorkspace(); vi.unstubAllEnvs() })

describe('TL108 complete destination routing audit', () => {
  it.each(['/profile', '/w/atlas-studio', '/w/atlas-studio/projects', '/w/atlas-studio/my-tasks', '/w/atlas-studio/members', '/w/atlas-studio/settings', '/projects/website-redesign/board', '/projects/website-redesign/list', '/projects/website-redesign/calendar', '/projects/website-redesign/expenses', '/projects/website-redesign/tasks/WEB-18'])('returns to %s after two failed attempts and then success', async path => {
    auth.login.mockRejectedValueOnce(new Error('Attempt one')).mockRejectedValueOnce(new Error('Attempt two'))
    const target = path + '?qa=retained#section'
    const { user } = show(target)
    await user.type(screen.getByLabelText('Email'), 'qa@example.com')
    await user.type(screen.getByLabelText('Password'), 'Test123!')
    for (const message of ['Attempt one', 'Attempt two']) {
      await user.click(screen.getByRole('button', { name: 'Log in' }))
      expect(await screen.findByText(message)).toBeTruthy()
      expect(screen.getByTestId('qa-route').textContent).toBe(`/login?returnTo=${encodeURIComponent(target)}`)
    }
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    await waitFor(() => expect(screen.getByTestId('qa-route').textContent).toBe(target))
  })
  it.each(['mock-invite-token', 'expired', 'used', 'wrong', 'invalid', 'malformed.token'])('opens invitation state %s without authentication', token => {
    show(`/invite/${token}`)
    expect(screen.getByRole('heading', { name: /Join/ })).toBeTruthy()
    expect(screen.getByTestId('qa-route').textContent).toBe(`/invite/${token}`)
    if (token === 'mock-invite-token') expect(screen.getByRole('link', { name: 'Log in to accept' }).getAttribute('href')).toContain('returnTo=%2Finvite%2Fmock-invite-token')
    else if (token === 'used') expect(screen.getByText('This invitation was already used.')).toBeTruthy()
    else expect(screen.getByRole('alert')).toBeTruthy()
  })
  it('preserves invitation destination and email through login navigation', async () => {
    const { user } = show('/invite/mock-invite-token')
    await user.click(screen.getByRole('link', { name: 'Log in to accept' }))
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('sara@northwind.io')
    expect(screen.getByTestId('qa-route').textContent).toContain('returnTo=%2Finvite%2Fmock-invite-token')
  })
  it('uses first token query parameter deterministically without persisting it', async () => {
    const { user } = show('/reset-password?token=first&token=second')
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'Test123!' } })
    fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'Test123!' } })
    await user.click(screen.getByRole('button', { name: 'Set new password' }))
    await waitFor(() => expect(auth.publicAuthRequest).toHaveBeenCalledWith('reset-password', { token: 'first', password: 'Test123!' }))
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })
  it('supports router Back and Forward between workspace screens', async () => {
    auth.status = 'authenticated'
    const { user } = show('/w/atlas-studio')
    await user.click(screen.getByRole('link', { name: 'Members' }))
    expect(screen.getByTestId('qa-route').textContent).toBe('/w/atlas-studio/members')
    await user.click(screen.getByRole('button', { name: 'QA Back' }))
    expect(screen.getByTestId('qa-route').textContent).toBe('/w/atlas-studio')
    await user.click(screen.getByRole('button', { name: 'QA Forward' }))
    expect(screen.getByTestId('qa-route').textContent).toBe('/w/atlas-studio/members')
  })
})

describe('TL108 requirements regressions (failures retained)', () => {
  it('accepts a matching signed-in email with case/whitespace normalization and marks the invite used', async () => {
    auth.status = 'authenticated'
    auth.email = ' SARA@NORTHWIND.IO '
    const { user } = show('/invite/mock-invite-token')
    await user.click(screen.getByRole('button', { name: 'Accept and join Atlas Studio' }))
    await waitFor(() => expect(screen.getByTestId('qa-route').textContent).toBe('/w/atlas-studio'))
    expect(findInvitation('mock-invite-token')?.status).toBe('Accepted')
  })
  it.each(['maya@atlasstudio.co', undefined, ''])('refuses invitation acceptance for session email %j even when profile email matches', email => {
    auth.status = 'authenticated'
    auth.email = email
    updateWorkspace(draft => { draft.profile.email = 'sara@northwind.io' })
    show('/invite/mock-invite-token')
    expect(screen.queryByRole('button', { name: /Accept and join/ })).toBeNull()
    expect(screen.getByRole('alert').textContent).toContain('This invitation is for sara@northwind.io')
    expect(getWorkspace().invitations.find(invite => invite.id === 'invite-sara')?.status).toBe('Pending')
  })
  it('BUG-001: nonexistent workspace must not render another workspace data', async () => {
    auth.status = 'authenticated'
    show('/w/nonexistent-workspace/members')
    expect(await screen.findByText(/workspace not found/i)).toBeTruthy()
    expect(screen.queryAllByText('Maya Haddad')).toHaveLength(0)
  })
  it('BUG-002: a different authenticated account must not accept an email-specific invite', () => {
    auth.status = 'authenticated'
    show('/invite/mock-invite-token')
    expect(screen.queryByRole('button', { name: /Accept and join/ })).toBeNull()
  })
  it('BUG-003: malformed server field details must not throw during error mapping', () => {
    const error = new ApiError(422, { code: 'VALIDATION', message: 'Invalid.', fields: JSON.parse('{"email":null}') })
    expect(() => applyAuthError(error, vi.fn(), ['email'])).not.toThrow()
  })
})
