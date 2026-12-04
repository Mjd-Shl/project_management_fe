// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import AppLayout from '../src/layout/AppLayout'
import { createDesignWorkspace } from '../src/apis/mocks/designData'
import { getWorkspace, initializeWorkspace, resetWorkspace, useWorkspace } from '../src/services/workspaceStore'
import { ApiError } from '../src/apis/client'
import { TooltipProvider } from '../src/components/ui/Tooltip'

const api = vi.hoisted(() => ({ request: vi.fn() }))
vi.mock('../src/apis', () => ({ api }))
vi.mock('../src/services/authSession', () => ({ useSession: () => ({ status: 'authenticated', user: { id: 'mh', name: 'Maya Haddad' } }), logout: vi.fn() }))
function Content() { const state = useWorkspace(); return <p>Workspace content: {state.workspace.name}</p> }
function Navigation() {
  const navigate = useNavigate()
  return <><button onClick={() => navigate('/w/missing/members')}>Open missing workspace</button><button onClick={() => navigate('/w/atlas-studio/members')}>Open Atlas</button></>
}
function show(path: string) {
  return { user: userEvent.setup(), ...render(<MemoryRouter initialEntries={[path]}><Routes><Route element={<AppLayout />}><Route path="/w/:workspaceId/*" element={<Content />} /></Route></Routes><Navigation /></MemoryRouter>, { wrapper: TooltipProvider }) }
}
beforeEach(() => { resetWorkspace(createDesignWorkspace()); vi.stubEnv('VITE_USE_MOCKS', 'true'); api.request.mockReset() })
afterEach(() => { cleanup(); resetWorkspace(); vi.unstubAllEnvs() })

describe('workspace route identity', () => {
  it.each(['', '/projects', '/my-tasks', '/members', '/settings'])('rejects an unknown workspace on route %s without current workspace content', async suffix => {
    show(`/w/missing${suffix}`)
    expect(screen.queryByText(/Workspace content:/)).toBeNull()
    expect(await screen.findByText('Workspace not found')).toBeTruthy()
    expect(screen.queryByRole('complementary', { name: 'Main sidebar' })).toBeNull()
    expect(getWorkspace().members).toEqual([])
    expect(getWorkspace().projects).toEqual([])
  })
  it('rejects an invalid ID after navigating from a valid workspace and allows returning', async () => {
    const { user } = show('/w/atlas-studio/members')
    expect(screen.getByText('Workspace content: Atlas Studio')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Open missing workspace' }))
    expect(await screen.findByText('Workspace not found')).toBeTruthy()
    expect(screen.queryByText('Workspace content: Atlas Studio')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Open Atlas' }))
    expect(await screen.findByText('Workspace content: Atlas Studio')).toBeTruthy()
  })
  it.each([403, 404])('handles API %i without showing another workspace', async status => {
    vi.stubEnv('VITE_USE_MOCKS', 'false')
    api.request.mockRejectedValue(new ApiError(status, { code: 'UNAVAILABLE', message: 'Unavailable' }))
    show('/w/restricted/members')
    expect(await screen.findByText(status === 403 ? 'Access denied' : 'Workspace not found')).toBeTruthy()
    expect(screen.queryByText(/Workspace content:/)).toBeNull()
    expect(api.request).toHaveBeenCalledWith('/api/v1/workspaces/{workspaceId}', 'get', { params: { workspaceId: 'restricted' } })
    expect(getWorkspace().members).toEqual([])
  })
  it('loads the requested API workspace rather than the first workspace', async () => {
    vi.stubEnv('VITE_USE_MOCKS', 'false')
    api.request.mockImplementation(async (path: string) => path === '/api/v1/workspaces/{workspaceId}' ? { data: { id: 'another', name: 'Another workspace' } } : { data: [] })
    show('/w/another/projects')
    expect(await screen.findByText('Workspace content: Another workspace')).toBeTruthy()
    expect(api.request).not.toHaveBeenCalledWith('/api/v1/workspaces', expect.anything(), expect.anything())
    expect(api.request).toHaveBeenCalledWith('/api/v1/workspaces/{workspaceId}/projects', 'get', expect.objectContaining({ params: { workspaceId: 'another' } }))
  })
  it('ignores a workspace load that completes after another ID was requested', async () => {
    vi.stubEnv('VITE_USE_MOCKS', 'false')
    let release!: (result: { data: { id: string; name: string } }) => void
    api.request.mockImplementation(async (path: string, _method: string, options: { params: { workspaceId: string } }) => {
      if (path === '/api/v1/workspaces/{workspaceId}' && options.params.workspaceId === 'slow') return new Promise(resolve => { release = resolve })
      return path === '/api/v1/workspaces/{workspaceId}' ? { data: { id: 'newer', name: 'Newer workspace' } } : { data: [] }
    })
    const slow = initializeWorkspace('slow')
    await waitFor(() => expect(release).toBeTypeOf('function'))
    await initializeWorkspace('newer')
    release({ data: { id: 'slow', name: 'Stale workspace' } })
    await slow
    expect(getWorkspace().workspace).toMatchObject({ id: 'newer', name: 'Newer workspace' })
  })
})
