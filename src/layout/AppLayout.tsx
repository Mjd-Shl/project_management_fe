import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Menu } from 'lucide-react'
import { api, workspaceId } from '../apis'
import type { components } from '../apis/schema'
import { fetchProjects } from '../services/projectsApi'
import { logout, useSession } from '../services/authSession'
import { Drawer } from '../components/ui/Drawer'
import { Button } from '../components/ui/Button'
import { IconButton } from '../components/ui/IconButton'
import { AppShellContext } from './AppShellContext'
import logo from '../assets/taskline-logo.svg'

export default function AppLayout() {
  const session = useSession()
  const location = useLocation()
  const [menuPath, setMenuPath] = useState<string | null>(null)
  const menu = menuPath === location.pathname
  const setMenu = (open: boolean) => setMenuPath(open ? location.pathname : null)
  const [projects, setProjects] = useState<components['schemas']['Project'][]>([])
  const [workspace, setWorkspace] = useState('Workspace')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    Promise.all([api.request('/api/v1/workspaces/{workspaceId}', 'get', { params: { workspaceId } }), fetchProjects()])
      .then(([result, list]) => { if (active) { setWorkspace(result.data.name); setProjects(list.projects); setError('') } })
      .catch(() => { if (active) setError('Could not load workspace navigation.') })
    return () => { active = false }
  }, [attempt])
  const base = `/w/${workspaceId}`
  const navigation = <div onClick={event => { if ((event.target as HTMLElement).closest('a')) setMenu(false) }} className="flex h-full flex-col gap-5 bg-nav p-4 text-nav-ink">
    <Link to="/" className="flex items-center gap-3 font-bold tracking-widest"><img src={logo} width={28} height={28} alt="" />TASKLINE</Link>
    <p className="font-semibold">{workspace}</p>
    <nav aria-label="Workspace navigation" className="flex flex-col gap-2">
      {[[base, 'Dashboard'], [`${base}/my-tasks`, 'My Tasks'], ['/', 'Projects'], [`${base}/members`, 'Members'], [`${base}/settings`, 'Settings']].map(([to, label]) => <NavLink key={to} to={to} end className="rounded-control px-3 py-2 hover:bg-nav-2 aria-[current=page]:bg-nav-2">{label}</NavLink>)}
    </nav>
    <nav aria-label="Projects" className="flex flex-col gap-2"><p className="text-cap text-nav-muted">Projects</p>{projects.filter(project => !project.archived).map(project => <Link key={project.id} to={`/projects/${project.id}/board`} aria-label={`Open project ${project.name}`} className="rounded-control px-3 py-2 hover:bg-nav-2">{project.name}</Link>)}</nav>
    {error && <div role="alert"><p>{error}</p><Button variant="secondary" onClick={() => setAttempt(value => value + 1)}>Retry</Button></div>}
  </div>
  return <AppShellContext.Provider value={true}><div className="flex h-dvh bg-canvas text-ink">
    <aside className="hidden w-60 shrink-0 overflow-y-auto bg-nav md:block">{navigation}</aside>
    <Drawer key={location.pathname} open={menu} onOpenChange={setMenu} title="Navigation" side="left">{navigation}</Drawer>
    <div className="flex min-w-0 flex-1 flex-col">
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line bg-surface px-4">
        <IconButton className="md:hidden!" label="Open menu" icon={<Menu size={20} />} onClick={() => setMenu(true)} />
        <span className="flex-1">{workspace}</span><Link to="/profile">{session.user?.name ?? 'Profile'}</Link>
        <Button variant="ghost" onClick={() => { void logout().catch(() => setError('Signed out locally. Server logout will retry when online.')) }}>Log out</Button>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto"><Outlet /></main>
    </div>
  </div></AppShellContext.Provider>
}
