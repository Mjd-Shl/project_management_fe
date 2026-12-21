// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App'
import { db, resetDb } from '../../src/apis/mocks/db'
import { handlers } from '../../src/apis/mocks/handlers'

vi.mock('../../src/apis', async () => {
  const { createApiClient } = await import('../../src/apis/client')
  return {
    api: createApiClient({ baseUrl: 'http://localhost', fetch: (input, init) => globalThis.fetch(input, init) }),
  }
})

const server = setupServer(...handlers)
let requests: Request[] = []
server.events.on('request:start', ({ request }) => { requests.push(request) })
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())
beforeEach(() => { resetDb(); requests = [] })
afterEach(() => { cleanup(); server.resetHandlers() })

function show(path: string) {
  window.history.replaceState({}, '', path)
  return { user: userEvent.setup(), ...render(<App />) }
}

describe('first-run and workspace routing', () => {
  it('sends a user with no workspaces to create-your-first-workspace', async () => {
    db.workspaces.length = 0
    show('/')
    expect(
      await screen.findByRole('heading', { name: 'Create your first workspace' }),
    ).toBeTruthy()
    expect(window.location.pathname).toBe('/welcome')
  })
  it('sends a user with workspaces to their workspace dashboard', async () => {
    show('/')
    expect(await screen.findByRole('heading', { level: 1, name: 'Atlas Studio' })).toBeTruthy()
    expect(window.location.pathname).toBe('/w/atlas-studio')
  })
  it('creating a workspace invites teammates one by one and lands on its empty dashboard', async () => {
    const { user } = show('/welcome')
    await user.type(await screen.findByLabelText('Workspace name'), 'Field Notes')
    await user.type(screen.getByLabelText('Teammate email 1'), 'Sam@Example.com')
    await user.click(screen.getByRole('button', { name: 'Create workspace' }))
    expect(await screen.findByText('Invited 1 person as a member.')).toBeTruthy()
    expect(await screen.findByText('Field Notes is ready.')).toBeTruthy()
    expect(window.location.pathname).toBe('/w/field-notes')
    expect(await screen.findByText('No projects yet')).toBeTruthy()
    expect(db.invitations).toEqual([
      { workspaceId: 'field-notes', email: 'sam@example.com', role: 'MEMBER' },
    ])
  })
  it('requires a workspace name and valid invite emails', async () => {
    db.workspaces.length = 0
    const { user } = show('/welcome')
    await user.click(await screen.findByRole('button', { name: 'Create workspace' }))
    expect(await screen.findByText('Give your workspace a name.')).toBeTruthy()
    await user.type(screen.getByLabelText('Workspace name'), 'Field Notes')
    await user.type(screen.getByLabelText('Teammate email 1'), 'not-an-email')
    await user.click(screen.getByRole('button', { name: 'Create workspace' }))
    expect(await screen.findByText(/Check this address/)).toBeTruthy()
    expect(window.location.pathname).toBe('/welcome')
  })
})

describe('workspace switcher', () => {
  it('switches to the chosen workspace dashboard and updates the sidebar', async () => {
    const { user } = show('/w/atlas-studio')
    await user.click(await screen.findByRole('button', { name: 'Switch workspace' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Nimbus Field' }))
    expect(window.location.pathname).toBe('/w/nimbus-field')
    const switcher = await screen.findByRole('button', { name: 'Switch workspace' })
    expect(within(switcher).getByText('Nimbus Field')).toBeTruthy()
    expect(await screen.findByText('No projects yet')).toBeTruthy()
  })
})

describe('project pages', () => {
  it('keeps the existing projects page available from its workspace route', async () => {
    show('/w/atlas-studio/projects')
    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeTruthy()
  })

  it('load a project board from its URL alone, regardless of the workspace visited last', async () => {
    // Visit another workspace first: project pages must not depend on any
    // remembered "active workspace" (regression for the TL-115 review).
    show('/w/nimbus-field')
    expect(await screen.findByText('No projects yet')).toBeTruthy()
    cleanup()
    show('/projects/website-redesign/board')
    expect(await screen.findByRole('heading', { name: 'Website redesign' })).toBeTruthy()
    const switcher = screen.getAllByRole('button', { name: 'Switch workspace' })[0]
    expect(within(switcher).getByText('Atlas Studio')).toBeTruthy()
  })
})

describe('workspace dashboard', () => {
  it('renders independent workspace sections, an accessible status table toggle, and budget data', async () => {
    const { user } = show('/w/atlas-studio')
    const status = await screen.findByRole('region', { name: 'Tasks by status' })
    expect(await screen.findByRole('article', { name: 'Open tasks' })).toBeTruthy()
    expect(await screen.findByRole('article', { name: 'Overdue tasks' })).toBeTruthy()
    expect(await screen.findByRole('region', { name: 'Open tasks per member' })).toBeTruthy()
    expect(await screen.findByRole('region', { name: 'Recently completed' })).toBeTruthy()
    expect(await screen.findByRole('region', { name: 'Projects' })).toBeTruthy()
    const budget = await screen.findByRole('region', { name: 'Budgets' })
    expect(within(budget).getByText('$170.00')).toBeTruthy()
    expect(within(budget).getByText('2 expenses')).toBeTruthy()
    expect(screen.getByRole('article', { name: 'Completed in the last 7 days' }).textContent).toContain('3')
    expect(within(await screen.findByRole('region', { name: 'Recently completed' })).getAllByText(/^Completed /)).toHaveLength(3)

    await user.click(within(status).getByRole('button', { name: 'Show as table' }))
    expect(within(status).getByRole('table')).toBeTruthy()
    expect(within(status).getByRole('button', { name: 'Show chart' }).getAttribute('aria-pressed')).toBe('true')
    await user.click(within(status).getByRole('button', { name: 'Show chart' }))
    expect(within(status).getByRole('img', { name: 'Task distribution by status' })).toBeTruthy()
  })

  it('reuses dashboard projects for the shell and excludes archived projects from budgets', async () => {
    db.projects.push({ ...db.projects[0], id: 'archived-project', name: 'Archived project', archived: true })
    db.budgets.push({ id: 'archived-budget', projectId: 'archived-project', amount: 50000, currency: 'USD' })
    show('/w/atlas-studio')

    const budget = await screen.findByRole('region', { name: 'Budgets' })
    expect(within(budget).queryByText('Archived project')).toBeNull()
    expect(await screen.findByRole('link', { name: 'Open project Website redesign' })).toBeTruthy()
    expect(await screen.findByTestId('my-tasks-overdue-count')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Open project Archived project' })).toBeNull()
    expect(requests.filter((request) =>
      new URL(request.url).pathname === '/api/v1/workspaces/atlas-studio/projects',
    )).toHaveLength(1)
    expect(requests.filter((request) =>
      new URL(request.url).pathname === '/api/v1/projects/archived-project/budget',
    )).toHaveLength(0)
    expect(requests.some((request) =>
      new URL(request.url).pathname.includes('/activity'),
    )).toBe(false)
  })

  it('keeps project and budget sections available when task data fails', async () => {
    server.use(
      http.get('*/api/v1/projects/:projectId/tasks', () =>
        HttpResponse.json(
          { error: { code: 'UNAVAILABLE', message: 'Task service unavailable.' } },
          { status: 503 },
        ),
      ),
    )
    show('/w/atlas-studio')
    expect((await screen.findAllByText('Task service unavailable.')).length).toBeGreaterThan(0)
    const projects = await screen.findByRole('region', { name: 'Projects' })
    expect(within(projects).getByRole('link', { name: 'Website redesign' })).toBeTruthy()
    const budgets = await screen.findByRole('region', { name: 'Budgets' })
    expect(within(budgets).getByText('$170.00')).toBeTruthy()
  })

  it('keeps zero-budget progress safe and opens task details using the existing route', async () => {
    db.budgets[0].amount = 0
    const { user } = show('/w/atlas-studio')
    const budget = await screen.findByRole('region', { name: 'Budgets' })
    const progress = await within(budget).findByRole('progressbar', {
      name: 'Website redesign approved budget progress',
    })
    expect(progress.getAttribute('aria-valuemax')).toBe('1')
    expect(progress.getAttribute('aria-valuenow')).toBe('1')

    const recent = await screen.findByRole('region', { name: 'Recently completed' })
    expect(within(recent).getByText('Launch website')).toBeTruthy()
    await user.click(
      await screen.findByRole('link', { name: 'Open task WEB-29: Launch website' }),
    )
    expect(window.location.pathname).toBe('/projects/website-redesign/tasks/WEB-29')
    expect(await screen.findByRole('dialog')).toBeTruthy()
  })
})

describe('workspace settings', () => {
  it('lets an owner rename the workspace', async () => {
    const { user } = show('/w/atlas-studio/settings')
    const input = await screen.findByLabelText('Name')
    await user.clear(input)
    await user.type(input, 'Atlas Studio Co')
    await user.click(screen.getByRole('button', { name: 'Save name' }))
    expect(await screen.findByText('Workspace renamed.')).toBeTruthy()
    expect(db.workspaces[0].name).toBe('Atlas Studio Co')
  })
  it('shows members a read-only name and no danger zone', async () => {
    show('/w/nimbus-field/settings')
    const input = await screen.findByLabelText('Name')
    expect(input.getAttribute('readonly')).not.toBeNull()
    expect(screen.getByText('Only owners and admins can rename this workspace.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Save name' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Delete this workspace' })).toBeNull()
    expect(screen.getByText('Member')).toBeTruthy()
  })
  it('requires typing the workspace name to confirm deletion, then lands in the next workspace', async () => {
    const { user } = show('/w/atlas-studio/settings')
    await user.click(await screen.findByRole('button', { name: 'Delete this workspace' }))
    const confirm = await screen.findByRole('button', { name: 'Delete workspace' })
    expect(confirm.hasAttribute('disabled')).toBe(true)
    await user.type(screen.getByLabelText('Type “Atlas Studio” to confirm'), 'Atlas Studio')
    expect(confirm.hasAttribute('disabled')).toBe(false)
    await user.click(confirm)
    expect(await screen.findByText('Atlas Studio was deleted.')).toBeTruthy()
    expect(window.location.pathname).toBe('/w/nimbus-field')
  })
  it('deleting the only workspace lands on create-your-first-workspace', async () => {
    db.workspaces.splice(1)
    const { user } = show('/w/atlas-studio/settings')
    await user.click(await screen.findByRole('button', { name: 'Delete this workspace' }))
    await user.type(
      await screen.findByLabelText('Type “Atlas Studio” to confirm'),
      'Atlas Studio',
    )
    await user.click(screen.getByRole('button', { name: 'Delete workspace' }))
    expect(
      await screen.findByRole('heading', { name: 'Create your first workspace' }),
    ).toBeTruthy()
    expect(window.location.pathname).toBe('/welcome')
  })
})
