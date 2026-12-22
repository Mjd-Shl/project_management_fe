// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../src/apis/client'
import { ArchiveUndoToast } from '../../src/components/projects/ArchiveUndoToast'
import { ProjectDialog } from '../../src/components/projects/ProjectDialog'
import { ProjectForm } from '../../src/components/projects/ProjectForm'
import { useProjects } from '../../src/hooks/projects/useProjects'
import { useWorkspaceData } from '../../src/hooks/workspaces/useWorkspaceData'
import ProjectsPage from '../../src/pages/ProjectsPage'
import { WorkspacesContext } from '../../src/services/workspaces/workspaceContext'
import type { Project, WorkspaceMember, WorkspacePermissions } from "../../src/types/api/apiTypes"

const serviceMocks = vi.hoisted(() => ({
  fetchProjects: vi.fn(),
  fetchWorkspaceMembers: vi.fn(),
  createProject: vi.fn(),
  updateProject: vi.fn(),
  archiveProject: vi.fn(),
  restoreProject: vi.fn(),
}))

vi.mock('../../src/apis/projects/projectsApi', () => serviceMocks)

const member: WorkspaceMember = { id: 'ali', name: 'Ali Hassan', avatarUrl: null }
const project: Project = {
  id: 'website-redesign',
  workspaceId: 'atlas-studio',
  name: 'Website redesign',
  key: 'WEB',
  color: '#6965db',
  description: 'Refresh the marketing site.',
  openTaskCount: 9,
  progress: 25,
  archived: false,
  members: [member],
}
const ownerPermissions: WorkspacePermissions = {
  canCreate: true,
  canEdit: true,
  canArchive: true,
  canViewArchived: true,
}
const viewerPermissions: WorkspacePermissions = {
  canCreate: false,
  canEdit: false,
  canArchive: false,
  canViewArchived: false,
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

function renderProjectsPage() {
  return render(
    <WorkspacesContext.Provider
      value={{
        workspaces: [{ id: 'atlas-studio', name: 'Atlas Studio', role: 'OWNER' }],
        loading: false,
        loaded: true,
        error: '',
        reload: async () => {},
      }}
    >
      <MemoryRouter initialEntries={['/w/atlas-studio']}>
        <Routes>
          <Route path="/w/:workspaceId" element={<ProjectsPage />} />
        </Routes>
      </MemoryRouter>
    </WorkspacesContext.Provider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  serviceMocks.fetchProjects.mockResolvedValue({
    projects: [project],
    permissions: ownerPermissions,
  })
  serviceMocks.fetchWorkspaceMembers.mockResolvedValue([member])
  serviceMocks.createProject.mockImplementation(async (_workspaceId, values) => ({
    ...project,
    ...values,
    id: 'new-project',
  }))
  serviceMocks.updateProject.mockImplementation(async (id, values) => ({
    ...project,
    ...values,
    id,
  }))
  serviceMocks.archiveProject.mockResolvedValue(undefined)
  serviceMocks.restoreProject.mockResolvedValue(undefined)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  toast.dismiss()
})

describe('ProjectForm', () => {
  it('suggests a key, uppercases manual edits, and preserves them when the name changes', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(
      <ProjectForm
        project={null}
        members={[]}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
        onSubmittingChange={vi.fn()}
      />,
    )

    const name = screen.getByLabelText(/Project name/)
    const key = screen.getByLabelText(/Project key/) as HTMLInputElement
    await user.type(name, 'Mars Launch')
    await waitFor(() => expect(key.value).toBe('MARSLA'))
    await user.clear(key)
    await user.type(key, 'ab1c')
    expect(key.value).toBe('ABC')
    await user.clear(name)
    await user.type(name, 'Ocean Update')
    expect(key.value).toBe('ABC')
  })

  it('preserves a legacy read-only project key when editing', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const legacyProject = { ...project, key: 'old_123' }
    render(
      <ProjectForm
        project={legacyProject}
        members={[member]}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
        onSubmittingChange={vi.fn()}
      />,
    )

    const key = screen.getByLabelText(/Project key/) as HTMLInputElement
    expect(key.readOnly).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][0].key).toBe('old_123')
  })

  it('shows API field and general errors without clearing entered data', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockRejectedValue(
      new ApiError(400, {
        code: 'VALIDATION',
        message: 'The project could not be saved.',
        fields: { name: ['That name is already in use.'] },
      }),
    )
    render(
      <ProjectForm
        project={null}
        members={[]}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
        onSubmittingChange={vi.fn()}
      />,
    )

    const name = screen.getByLabelText(/Project name/) as HTMLInputElement
    await user.type(name, 'New project')
    await user.click(screen.getByRole('button', { name: 'Create project' }))
    expect(await screen.findByText('That name is already in use.')).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toContain('The project could not be saved.')
    expect(name.value).toBe('New project')
  })
})

describe('ProjectDialog', () => {
  it('traps keyboard focus and restores focus to the exact opener', async () => {
    const user = userEvent.setup()
    function Harness() {
      const [open, setOpen] = useState(false)
      const opener = useRef<HTMLElement | null>(null)
      return (
        <>
          <button onClick={(event) => {
            opener.current = event.currentTarget
            setOpen(true)
          }}>Open projects</button>
          {open && (
            <ProjectDialog
              project={null}
              members={[]}
              opener={opener.current}
              onClose={() => setOpen(false)}
              onSubmit={async () => undefined}
            />
          )}
        </>
      )
    }

    render(<Harness />)
    const opener = screen.getByRole('button', { name: 'Open projects' })
    await user.click(opener)
    const dialog = await screen.findByRole('dialog')
    const closeButton = within(dialog).getByRole('button', { name: 'Close dialog' })
    closeButton.focus()
    await user.keyboard('{Shift>}{Tab}{/Shift}')
    expect(document.activeElement).toBe(
      within(dialog).getByRole('button', { name: 'Create project' }),
    )

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(opener)
  })

  it('cannot be dismissed by Escape, close, or backdrop while submitting', async () => {
    const user = userEvent.setup()
    const pending = deferred<void>()
    const onSubmit = vi.fn(() => pending.promise)

    function Harness() {
      const [open, setOpen] = useState(false)
      const opener = useRef<HTMLElement | null>(null)
      return (
        <>
          <button onClick={(event) => {
            opener.current = event.currentTarget
            setOpen(true)
          }}>Open projects</button>
          {open && (
            <ProjectDialog
              project={null}
              members={[]}
              opener={opener.current}
              onClose={() => setOpen(false)}
              onSubmit={async () => {
                await onSubmit()
                setOpen(false)
              }}
            />
          )}
        </>
      )
    }

    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Open projects' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Project name/), 'Test project')
    await user.click(within(dialog).getByRole('button', { name: 'Create project' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())

    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(within(dialog).getByRole('button', { name: 'Close dialog' }).hasAttribute('disabled')).toBe(true)
    const overlay = document.querySelector('.dialog-backdrop')
    expect(overlay).not.toBeNull()
    await user.click(overlay as HTMLElement)
    expect(screen.getByRole('dialog')).toBeTruthy()

    await act(async () => pending.resolve())
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })
})

describe('ProjectsPage workflows', () => {
  it('creates a project with a manual key and closes only after success', async () => {
    const user = userEvent.setup()
    renderProjectsPage()
    await screen.findByRole('link', { name: 'Website redesign' })
    await user.click(screen.getByRole('button', { name: 'Create project' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Project name/), 'New Launch')
    const key = within(dialog).getByLabelText(/Project key/) as HTMLInputElement
    await user.clear(key)
    await user.type(key, 'q4x')
    await user.click(within(dialog).getByRole('button', { name: 'Create project' }))
    await waitFor(() => expect(serviceMocks.createProject).toHaveBeenCalledWith(
      'atlas-studio',
      expect.objectContaining({ name: 'New Launch', key: 'QX' }),
    ))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('hides create, edit, and archive controls for viewers', async () => {
    serviceMocks.fetchProjects.mockResolvedValue({
      projects: [project],
      permissions: viewerPermissions,
    })
    renderProjectsPage()
    await screen.findByRole('link', { name: 'Website redesign' })
    expect(screen.queryByRole('button', { name: 'Create project' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Edit Website redesign' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Archive Website redesign' })).toBeNull()
  })

  it('shows the empty state when the workspace has no projects', async () => {
    serviceMocks.fetchProjects.mockResolvedValue({
      projects: [],
      permissions: ownerPermissions,
    })
    renderProjectsPage()
    expect(await screen.findByText('No projects yet')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Create your first project' })).toBeTruthy()
  })

  it('keeps the loading state visible while workspace requests are pending', async () => {
    const pending = deferred<{
      projects: Project[]
      permissions: WorkspacePermissions
    }>()
    serviceMocks.fetchProjects.mockReturnValue(pending.promise)
    renderProjectsPage()
    expect(await screen.findByText('Loading your projects')).toBeTruthy()
    pending.resolve({ projects: [project], permissions: ownerPermissions })
    expect(await screen.findByRole('link', { name: 'Website redesign' })).toBeTruthy()
  })

  it('shows API errors and can retry loading the workspace', async () => {
    const user = userEvent.setup()
    serviceMocks.fetchProjects
      .mockRejectedValueOnce(new Error('Workspace unavailable.'))
      .mockResolvedValueOnce({ projects: [project], permissions: ownerPermissions })
    renderProjectsPage()
    expect(await screen.findByText('Workspace unavailable.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('link', { name: 'Website redesign' })).toBeTruthy()
    expect(serviceMocks.fetchProjects).toHaveBeenCalledTimes(2)
  })

  it('archives once and restores through the shared toast Undo action', async () => {
    const user = userEvent.setup()
    const customToast = vi.spyOn(toast, 'custom')
    renderProjectsPage()
    await screen.findByRole('link', { name: 'Website redesign' })
    await user.click(screen.getByRole('button', { name: 'Archive Website redesign' }))
    await waitFor(() => expect(serviceMocks.archiveProject).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(customToast).toHaveBeenCalledTimes(1))

    const renderUndo = customToast.mock.calls[0][0]
    const undoToast = renderUndo('undo-1')
    render(undoToast)
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(serviceMocks.restoreProject).toHaveBeenCalledWith(project.id))
    expect(await screen.findByRole('link', { name: 'Website redesign' })).toBeTruthy()
  })

  it('prevents duplicate archive requests while the first request is pending', async () => {
    const pending = deferred<void>()
    serviceMocks.archiveProject.mockReturnValue(pending.promise)
    const { result } = renderHook(() => useProjects('atlas-studio'))
    await waitFor(() => expect(result.current.visibleProjects).toHaveLength(1))

    let firstRequest!: Promise<void>
    let duplicateRequest!: Promise<void>
    act(() => {
      firstRequest = result.current.archive(project)
      duplicateRequest = result.current.archive(project)
    })
    expect(serviceMocks.archiveProject).toHaveBeenCalledTimes(1)

    await act(async () => {
      pending.resolve()
      await Promise.all([firstRequest, duplicateRequest])
    })
  })
})

describe('workspace data request cleanup', () => {
  it('aborts in-flight requests when the workspace hook unmounts', async () => {
    const pending = deferred<{
      projects: Project[]
      permissions: WorkspacePermissions
    }>()
    let requestSignal: AbortSignal | undefined
    serviceMocks.fetchProjects.mockImplementation((_workspaceId: string, signal: AbortSignal) => {
      requestSignal = signal
      return pending.promise
    })
    const { unmount } = renderHook(() => useWorkspaceData('atlas-studio'))
    await waitFor(() => expect(requestSignal).toBeDefined())

    unmount()
    expect(requestSignal?.aborted).toBe(true)
    pending.resolve({ projects: [project], permissions: ownerPermissions })
  })
})

describe('ArchiveUndoToast timer', () => {
  it('pauses its Undo timeout while hovered or focused', async () => {
    vi.useFakeTimers()
    const onExpire = vi.fn()
    const onUndo = vi.fn()
    render(
      <ArchiveUndoToast
        projectName="Website redesign"
        onUndo={onUndo}
        onExpire={onExpire}
      />,
    )
    const toastElement = screen.getByRole('status')

    act(() => vi.advanceTimersByTime(6000))
    fireEvent.mouseEnter(toastElement)
    act(() => vi.advanceTimersByTime(5000))
    expect(onExpire).not.toHaveBeenCalled()
    fireEvent.mouseLeave(toastElement)
    act(() => vi.advanceTimersByTime(500))
    fireEvent.focus(toastElement)
    act(() => vi.advanceTimersByTime(5000))
    expect(onExpire).not.toHaveBeenCalled()
    fireEvent.blur(toastElement, { relatedTarget: document.body })
    act(() => vi.advanceTimersByTime(499))
    expect(onExpire).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(1))
    expect(onExpire).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })
})
