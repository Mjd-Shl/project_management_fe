import { useCallback, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useParams } from 'react-router-dom'
import { Menu } from '../assets/icons'
import { api } from '../apis'
import type { Project } from '../types/api/apiTypes'
import type { NavigationProjects } from '../types/projects'
import { fetchProjects } from '../apis/projects/projectsApi'
import { logout, useSession } from '../services/auth/authSession'
import { Drawer } from '../components/ui/Drawer'
import { Badge } from '../components/ui/Badge'
import { useMyTasks } from '../hooks/tasks/useMyTasks'
import { Button } from '../components/ui/Button'
import { IconButton } from '../components/ui/IconButton'
import { AppShellContext, AppShellProjectsContext } from './AppShellContext'
import { useWorkspaces } from '../hooks/workspaces/useWorkspaces'
import { WorkspaceSwitcher } from '../components/workspaces/WorkspaceSwitcher'
import GlobalSearchTrigger from '../components/search/GlobalSearchTrigger'
import logo from '../assets/taskline-logo.svg'

export default function AppLayout() {
  const session = useSession()
  const { workspaceId: routeWorkspaceId, projectId } = useParams()
  const { workspaces } = useWorkspaces()
  const [projectWorkspaceId, setProjectWorkspaceId] = useState('')
  const workspaceId = routeWorkspaceId ?? (projectId ? projectWorkspaceId : workspaces[0]?.id) ?? ''
  const location = useLocation()
  const isDashboard = !!routeWorkspaceId && location.pathname.replace(/\/$/, '') === `/w/${encodeURIComponent(routeWorkspaceId)}`
  const myTasks = useMyTasks(workspaceId || undefined, isDashboard)
  const [menuPath, setMenuPath] = useState<string | null>(null)
  const menu = menuPath === location.pathname
  const setMenu = (open: boolean) => setMenuPath(open ? location.pathname : null)
  const [navigationProjects, setNavigationProjects] = useState<NavigationProjects>({ workspaceId: '', projects: [] })
  const updateProjects = useCallback((id: string, projects: Project[]) => {
    setNavigationProjects({ workspaceId: id, projects })
  }, [])
  const projects = navigationProjects.workspaceId === workspaceId ? navigationProjects.projects : []
  const [workspace, setWorkspace] = useState('Workspace')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    async function load() {
      const currentId = routeWorkspaceId ?? (projectId ? (await api.request('/api/v1/projects/{projectId}', 'get', { params: { projectId } })).data.workspaceId : workspaces[0]?.id)
      if (!currentId) return
      const [result, list] = await Promise.all([api.request('/api/v1/workspaces/{workspaceId}', 'get', { params: { workspaceId: currentId } }), isDashboard ? undefined : fetchProjects(currentId)])
      if (active) {
        setProjectWorkspaceId(currentId); setWorkspace(result.data.name); setError('')
        if (list) updateProjects(currentId, list.projects)
      }
    }
    void load()
      .catch(() => { if (active) setError('Could not load workspace navigation.') })
    return () => { active = false }
  }, [attempt, routeWorkspaceId, projectId, workspaces, isDashboard, updateProjects])
  const base = `/w/${encodeURIComponent(workspaceId)}`
  const navigation = <div onClick={event => { if ((event.target as HTMLElement).closest('a')) setMenu(false) }} className="flex h-full flex-col gap-5 bg-nav p-4 text-nav-ink">
    <Link to="/" className="flex items-center gap-3 font-bold tracking-widest"><img src={logo} width={28} height={28} alt="" />TASKLINE</Link>
    <WorkspaceSwitcher currentId={workspaceId} currentName={workspace} />
    <nav aria-label="Workspace navigation" className="flex flex-col gap-2">
      {[[base, 'Dashboard'], [`${base}/my-tasks`, 'My Tasks'], [`${base}/projects`, 'Projects'], [`${base}/members`, 'Members'], [`${base}/settings`, 'Settings']].map(([to, label]) => <NavLink key={to} to={to} end className="flex items-center gap-2 rounded-control px-3 py-2 hover:bg-nav-2 aria-[current=page]:bg-nav-2">
        <span>{label}</span>
        {label === 'My Tasks' && !myTasks.loading && myTasks.data && myTasks.overdueAndTodayCount > 0 && (
          <Badge
            variant="neutral"
            data-testid="my-tasks-overdue-count"
            aria-label={`${myTasks.overdueAndTodayCount} overdue or due today`}
            className="ml-auto bg-nav-2! text-nav-ink!"
          >
            {myTasks.overdueAndTodayCount}
          </Badge>
        )}
      </NavLink>)}
    </nav>
    <nav aria-label="Projects" className="flex flex-col gap-2"><p className="text-cap text-nav-muted">Projects</p>{projects.filter(project => !project.archived).map(project => <Link key={project.id} to={`/projects/${project.id}/board`} aria-label={`Open project ${project.name}`} className="rounded-control px-3 py-2 hover:bg-nav-2">{project.name}</Link>)}</nav>
    {error && <div role="alert"><p>{error}</p><Button variant="secondary" onClick={() => setAttempt(value => value + 1)}>Retry</Button></div>}
  </div>
  return <AppShellContext.Provider value={true}><AppShellProjectsContext.Provider value={updateProjects}><div className="flex h-dvh bg-canvas text-ink">
    <aside className="hidden w-60 shrink-0 overflow-y-auto bg-nav md:block">{navigation}</aside>
    <Drawer key={location.pathname} open={menu} onOpenChange={setMenu} title="Navigation" side="left">{navigation}</Drawer>
    <div className="flex min-w-0 flex-1 flex-col">
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line bg-surface px-4">
        <IconButton className="md:hidden!" label="Open menu" icon={<Menu size={20} />} onClick={() => setMenu(true)} />
        <span className="flex-1">{workspace}</span><GlobalSearchTrigger /><Link to="/profile">{session.user?.name ?? 'Profile'}</Link>
        <Button variant="ghost" onClick={() => { void logout().catch(() => setError('Signed out locally. Server logout will retry when online.')) }}>Log out</Button>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto"><Outlet /></main>
    </div>
  </div></AppShellProjectsContext.Provider></AppShellContext.Provider>
}
