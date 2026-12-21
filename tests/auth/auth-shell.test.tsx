// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import App from '../../src/App'
import { handlers } from '../../src/apis/mocks/handlers'

const session = vi.hoisted(() => ({
  state: { status: 'authenticated', user: { id: 'ali', name: 'Ali' } },
  restore: vi.fn().mockResolvedValue(undefined),
}))
vi.mock('../../src/services/auth/authSession', () => ({
  useSession: () => session.state,
  restoreSession: session.restore,
  logout: vi.fn(),
}))
vi.mock('../../src/apis', async () => {
  const { createApiClient } = await import('../../src/apis/client')
  return { api: createApiClient({ baseUrl: 'http://localhost', fetch: (input, init) => globalThis.fetch(input, init) }), workspaceId: 'atlas-studio' }
})
const server = setupServer(...handlers)
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())
beforeEach(() => {
  session.state.status = 'authenticated'
  session.restore.mockClear()
  window.history.replaceState({}, '', '/profile')
})
afterEach(() => { cleanup(); server.resetHandlers() })

it('keeps the profile route visible when workspace navigation fails', async () => {
  server.use(http.get('*/api/v1/workspaces/:workspaceId', () => HttpResponse.json({ error: { code: 'UNAVAILABLE', message: 'Offline' } }, { status: 503 })))
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Profile' })).toBeTruthy()
  expect(await screen.findByText('Could not load workspace navigation.')).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Profile' })).toBeTruthy()
})
it('sends anonymous deep links to login with their full return destination', async () => {
  session.state.status = 'anonymous'
  window.history.replaceState({}, '', '/projects/website-redesign/calendar?q=design#today')
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'Log in to Taskline' })).toBeTruthy()
  expect(new URLSearchParams(window.location.search).get('returnTo')).toBe('/projects/website-redesign/calendar?q=design#today')
})
it('waits for session restoration before rendering protected content', () => {
  session.state.status = 'loading'
  render(<App />)
  expect(screen.getByRole('status').textContent).toContain('Restoring your session')
  expect(screen.queryByRole('heading', { name: 'Profile' })).toBeNull()
})
it('allows retrying a failed session restore', async () => {
  session.state.status = 'error'
  const user = userEvent.setup()
  render(<App />)
  await user.click(screen.getByRole('button', { name: 'Retry' }))
  expect(session.restore).toHaveBeenCalledTimes(2)
})
it('uses placeholders for invitations without an acceptance mutation', () => {
  window.history.replaceState({}, '', '/invite/example-token')
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Invitation' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: /accept/i })).toBeNull()
})

it('closes the mobile navigation after following a link', async () => {
  const user = userEvent.setup()
  render(<App />)
  await screen.findByRole('link', { name: 'Open project Website redesign' })
  await user.click(screen.getByRole('button', { name: 'Open menu' }))
  const navigation = await screen.findByRole('dialog', { name: 'Navigation' })
  await user.click(within(navigation).getByRole('link', { name: 'Members' }))
  expect(await screen.findByRole('heading', { name: 'Members' })).toBeTruthy()
  expect(screen.queryByRole('dialog', { name: 'Navigation' })).toBeNull()
})

it('keeps the workspace dashboard inside one authenticated shell', async () => {
  window.history.replaceState({}, '', '/w/atlas-studio')
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'Projects' })).toBeTruthy()
  expect(screen.getAllByRole('main')).toHaveLength(1)
  expect(screen.getAllByRole('navigation', { name: 'Workspace navigation' })).toHaveLength(1)
  expect(await screen.findByRole('link', { name: 'Open project Website redesign' })).toBeTruthy()
})

it('preserves the real workspace settings route after authentication', async () => {
  window.history.replaceState({}, '', '/w/atlas-studio/settings')
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'Workspace settings' })).toBeTruthy()
  expect(await screen.findByRole('heading', { name: 'Workspace name' })).toBeTruthy()
  expect(screen.getAllByRole('main')).toHaveLength(1)
})

it('preserves the real My Tasks page inside the authenticated shell', async () => {
  window.history.replaceState({}, '', '/w/atlas-studio/my-tasks')
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'My Tasks' })).toBeTruthy()
  expect(screen.getAllByRole('main')).toHaveLength(1)
})
