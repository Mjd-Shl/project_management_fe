import { Check, FolderKanban, LayoutDashboard, Plus, Settings } from '../assets/icons';
import { useContext, useState } from 'react'
import { AppShellContext } from '../layout/AppShellContext'
import { Link, useParams } from 'react-router-dom'
import GlobalSearchTrigger from '../components/search/GlobalSearchTrigger'
import { ProjectCard } from '../components/projects/ProjectCard'
import { ProjectDialog } from '../components/projects/ProjectDialog'
import { ProjectsListState } from '../components/projects/ProjectsListState'
import { ProjectsToolbar } from '../components/projects/ProjectsToolbar'
import { Button } from '../components/ui/Button'
import { WorkspaceSwitcher } from '../components/workspaces/WorkspaceSwitcher'
import { useProjects } from '../hooks/projects/useProjects'
import { useWorkspaces } from '../hooks/workspaces/useWorkspaces'
import type { ProjectDialogTarget } from "../types/projects"
import type { ProjectValues } from "../types/api/apiTypes"

export default function ProjectsPage() {
  const embedded = useContext(AppShellContext)
  const Content = embedded ? 'section' : 'main'
  const { workspaceId = '' } = useParams()
  const { workspaces } = useWorkspaces()
  const workspaceName = workspaces.find((workspace) => workspace.id === workspaceId)?.name ?? 'Workspace'
  const {
    archive,
    busyProjectIds,
    loadWorkspace,
    loading,
    members,
    pageError,
    permissions,
    saveProject,
    search,
    setSearch,
    setShowArchived,
    showArchived,
    visibleProjects,
  } = useProjects(workspaceId)
  const [dialogProject, setDialogProject] = useState<ProjectDialogTarget>()
  const [dialogOpener, setDialogOpener] = useState<HTMLElement | null>(null)

  function openDialog(project: ProjectDialogTarget, opener: HTMLElement) {
    setDialogOpener(opener)
    setDialogProject(project)
  }

  async function handleSave(values: ProjectValues) {
    await saveProject(dialogProject ?? null, values)
    setDialogProject(undefined)
  }

  const hasVisibleProjects = visibleProjects.length > 0

  return (
    <div className={embedded ? 'min-h-full' : 'app-shell'}>
      {!embedded && <aside className="sidebar">
        <a className="brand" href="#" aria-label="Aforium home">
          <span className="brand-mark">a</span>
          <span>aforium</span>
        </a>
        <WorkspaceSwitcher currentId={workspaceId} />
        <div className="nav-caption">WORKSPACE</div>
        <nav className="primary-nav" aria-label="Workspace navigation">
          <Link className="nav-item" to={`/w/${encodeURIComponent(workspaceId)}`}>
            <LayoutDashboard size={18} /> Dashboard
          </Link>
          <a className="nav-item" href="#projects"><FolderKanban size={18} /> Projects</a>
          <Link className="nav-item" to={`/w/${encodeURIComponent(workspaceId)}/settings`}>
            <Settings size={18} /> Settings
          </Link>
        </nav>
      </aside>}

      <Content className={embedded ? 'min-w-0' : 'main-content'} id="projects">
        <header className="topbar">
          <div className="breadcrumb"><span>{workspaceName}</span><span className="crumb-slash">/</span><strong>Projects</strong></div>
          <div className="topbar-right">
            {!embedded && <GlobalSearchTrigger />}
            <span className="today-label">Workspace projects</span>
          </div>
        </header>

        <section className="page-content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">YOUR WORKSPACE</p>
              <h1>Projects</h1>
              <p className="page-subtitle">A shared space to organize work and move it forward.</p>
            </div>
            {permissions.canCreate && (
              <Button
                className="px-4"
                onClick={(event) => openDialog(null, event.currentTarget)}
              >
                <Plus size={18} /> Create project
              </Button>
            )}
          </div>

          <ProjectsToolbar
            loading={loading}
            error={pageError}
            projectCount={visibleProjects.length}
            showArchived={showArchived}
            canViewArchived={permissions.canViewArchived}
            search={search}
            onShowArchivedChange={setShowArchived}
            onSearchChange={setSearch}
          />

          {pageError || loading || !hasVisibleProjects ? (
            <ProjectsListState
              loading={loading}
              error={pageError}
              showArchived={showArchived}
              search={search}
              canCreate={permissions.canCreate}
              onRetry={() => void loadWorkspace()}
              onCreate={(opener) => openDialog(null, opener)}
            />
          ) : (
            <div className="project-grid">
              {visibleProjects.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  canEdit={permissions.canEdit}
                  canArchive={permissions.canArchive}
                  isBusy={busyProjectIds.has(project.id)}
                  onEdit={openDialog}
                  onArchive={(selected) => void archive(selected)}
                />
              ))}
            </div>
          )}

          {!loading && !pageError && (
            <div className="page-footnote">
              <span><Check size={14} /> Everything in one place</span>
              <span>{showArchived ? 'Archived projects' : 'Active workspace projects'}</span>
            </div>
          )}
        </section>
      </Content>

      {dialogProject !== undefined && (
        <ProjectDialog
          project={dialogProject}
          members={members}
          opener={dialogOpener}
          onClose={() => setDialogProject(undefined)}
          onSubmit={handleSave}
        />
      )}
    </div>
  )
}
