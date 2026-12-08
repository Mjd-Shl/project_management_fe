import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useMatch, useNavigate } from 'react-router-dom'
import { Bell, ChevronDown, ChevronRight, ChevronsUpDown, CircleHelp, FolderKanban, LayoutDashboard, ListTodo, LogOut, Menu, PanelLeftClose, Plus, Search, Settings, TriangleAlert, Users } from 'lucide-react'
import { Avatar } from '../components/ui/Avatar'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Drawer } from '../components/ui/Drawer'
import { Dropdown } from '../components/ui/Dropdown'
import { EmptyState } from '../components/ui/EmptyState'
import { IconButton } from '../components/ui/IconButton'
import { Input } from '../components/ui/Input'
import { Modal } from '../components/ui/Modal'
import { Skeleton } from '../components/ui/Skeleton'
import { Tooltip } from '../components/ui/Tooltip'
import { logout, useSession } from '../services/authSession'
import { initializeWorkspace, resetWorkspace, taskLink, updateWorkspace, useWorkspace } from '../services/workspaceStore'
import logo from '../assets/taskline-logo.svg'

export default function AppLayout() {
  const state = useWorkspace()
  const session = useSession()
  const location = useLocation()
  const navigate = useNavigate()
  const requestedWorkspaceId = useMatch('/w/:workspaceId/*')?.params.workspaceId
  const [menuOpen, setMenuOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [accountError, setAccountError] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const base = `/w/${state.workspace.id || 'atlas-studio'}`
  const project = state.projects.find(item => location.pathname.startsWith(`/projects/${item.id}/`))
  const currentPage = location.pathname === '/profile' ? 'Profile' : project ? location.pathname.includes('/tasks/') ? 'Task details' : location.pathname.split('/')[3] : location.pathname.split('/')[3] || 'Dashboard'
  const containedProjectView = /^\/projects\/[^/]+\/(board|expenses)\/?$/.test(location.pathname)
  const pageTitle = currentPage?.replaceAll('-', ' ').replace(/^./, char => char.toUpperCase()) || 'Dashboard'
  const unread = state.notifications.filter(notification => !notification.read).length
  const nav = [
    { label: 'Dashboard', path: base, icon: LayoutDashboard }, { label: 'My Tasks', path: `${base}/my-tasks`, icon: ListTodo },
    { label: 'Projects', path: `${base}/projects`, icon: FolderKanban }, { label: 'Members', path: `${base}/members`, icon: Users }, { label: 'Settings', path: `${base}/settings`, icon: Settings },
  ]
  useEffect(() => { void initializeWorkspace(requestedWorkspaceId) }, [requestedWorkspaceId])
  useEffect(() => () => resetWorkspace(), [])
  useEffect(() => {
    document.title = `${pageTitle} · Taskline`
    // A navigation closes transient chrome; it must not cover the next screen.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMenuOpen(false)
    setSearchOpen(false)
    setNotificationsOpen(false)
  }, [location.pathname, pageTitle])
  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setSearchOpen(open => !open) }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [])

  if (requestedWorkspaceId && state.ready && state.workspace.id !== requestedWorkspaceId) {
    return <div role="status">Loading workspace…</div>
  }
  const workspaceUnavailable = requestedWorkspaceId && state.requestedWorkspaceId === requestedWorkspaceId && [403, 404].includes(state.errorStatus ?? 0)
  if (workspaceUnavailable) {
    return <EmptyState title={state.errorStatus === 403 ? 'Access denied' : 'Workspace not found'} description="This workspace does not exist or you do not have access to it." action={<Link to="/"><Button variant="secondary">Back to home</Button></Link>} />
  }

  const sidebar = <div className="flex h-full min-h-0 flex-col bg-nav text-nav-ink">
    <div className="flex h-16 shrink-0 items-center gap-2 border-b border-surface/6 pr-3 pl-4">
      <Link to={base} className="inline-flex items-center gap-2.5" aria-label="Taskline home"><img src={logo} width={28} height={28} alt="" />{!collapsed && <b className="text-sm tracking-[.16em] text-primary-ink">TASKLINE</b>}</Link>
      <IconButton className="ml-auto! hidden! text-nav-muted! hover:bg-nav-2! md:inline-flex!" icon={<PanelLeftClose size={16} />} label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed(!collapsed)} />
    </div>
    <div className="px-3 pt-3 pb-1">
      <Dropdown align="start" trigger={<Button variant="ghost" className="h-10! w-full justify-start! gap-2.5! px-2! text-nav-ink! hover:bg-nav-2!"><span className="grid size-7 shrink-0 place-items-center rounded-[7px] bg-gold/15 text-[11px] font-semibold text-gold">{state.workspace.name.split(' ').map(word => word[0]).join('').slice(0, 2)}</span>{!collapsed && <><span className="flex min-w-0 flex-1 flex-col text-left"><b className="truncate text-[12.5px]">{state.workspace.name}</b><span className="text-[11px] text-nav-muted">{state.members.length} members · {state.profile.role}</span></span><ChevronsUpDown size={14} /></>}</Button>} items={[{ id: 'workspace', label: state.workspace.name, onSelect: () => navigate(base) }, { id: 'create', label: 'Create a workspace', icon: <Plus size={14} />, onSelect: () => navigate('/onboarding') }]} />
    </div>
    <nav aria-label="Workspace navigation" className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-3 py-2">
      {nav.map(item => <NavLink key={item.path} to={item.path} end className={({ isActive }) => `relative flex h-9 shrink-0 items-center gap-2.5 rounded-control px-2.5 text-[13.5px] ${isActive ? 'bg-nav-2 font-semibold text-primary-ink before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-gold' : 'hover:bg-nav-2'}`} title={collapsed ? item.label : undefined}><item.icon size={18} className={location.pathname === item.path ? 'text-gold' : 'text-nav-muted'} />{!collapsed && <span>{item.label}</span>}{!collapsed && item.label === 'My Tasks' && <span className="ml-auto rounded-full bg-gold px-1.5 text-[11px] font-bold text-primary">{state.tasks.filter(task => task.assigneeIds.includes('mh') && task.columnId !== 'done' && !!task.dueDate && task.dueDate <= new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Beirut' }).format(new Date())).length}</span>}</NavLink>)}
      {!collapsed && <p className="mx-2.5 mt-4! mb-1.5 text-[11px] leading-[14px] font-semibold tracking-[.08em] text-nav-muted uppercase">Projects</p>}
      {state.projects.filter(item => !item.archived).map(item => <NavLink key={item.id} to={`/projects/${item.id}/board`} title={collapsed ? item.name : undefined} className={({ isActive }) => `flex min-h-8 shrink-0 items-center gap-2 rounded-control px-2.5 text-[13px] ${isActive || project?.id === item.id ? 'bg-nav-2 text-primary-ink' : 'hover:bg-nav-2'}`}><span className="size-2 shrink-0 rounded-[2px]" style={{ backgroundColor: item.color }} />{!collapsed && <><span className="truncate">{item.name}</span><small className="ml-auto text-[10px] text-nav-muted">{item.key}</small></>}</NavLink>)}
      {state.profile.role !== 'Viewer' && <Link to={`${base}/projects?new=1`} className="flex min-h-8 shrink-0 items-center gap-2 rounded-control px-2.5 text-[13px] text-nav-muted hover:bg-nav-2"><Plus size={16} />{!collapsed && 'New project'}</Link>}
    </nav>
    {!collapsed && <footer className="border-t border-surface/6 px-4 py-3.5 text-[11.5px] text-nav-muted">An <b className="font-semibold text-gold">Aforium Academy</b> project</footer>}
  </div>

  const matchingProjects = state.projects.filter(item => !item.archived && `${item.name} ${item.key}`.toLowerCase().includes(query.toLowerCase()))
  const matchingTasks = state.tasks.filter(task => `${task.title} ${task.reference}`.toLowerCase().includes(query.toLowerCase()))

  return <div className={`grid h-dvh overflow-hidden bg-canvas ${collapsed ? 'md:grid-cols-[72px_minmax(0,1fr)]' : 'md:grid-cols-[248px_minmax(0,1fr)]'}`}>
    <a href="#workspace-content" className="sr-only z-[100] bg-surface p-3 focus:not-sr-only focus:absolute focus:left-4 focus:top-4">Skip to content</a>
    <aside className="hidden min-h-0 md:block" aria-label="Main sidebar">{sidebar}</aside>
    <Drawer open={menuOpen} onOpenChange={setMenuOpen} side="left" size="sm" title="Navigation"><div className="-mx-6 -mt-4 h-full min-h-[70dvh]">{sidebar}</div></Drawer>
    <div className="flex min-h-0 min-w-0 flex-col">
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line bg-surface px-4 sm:px-6">
        <IconButton className="md:hidden!" icon={<Menu size={18} />} label="Open menu" onClick={() => { setCollapsed(false); setMenuOpen(true) }} />
        <nav aria-label="Breadcrumbs" className="flex min-w-0 items-center gap-1.5 text-[13.5px] text-ink-3"><Link to={base} className="hidden truncate hover:text-ink sm:block">{state.workspace.name}</Link><ChevronRight size={14} className="hidden shrink-0 sm:block" />{project && <><Link className="hidden max-w-40 truncate hover:text-ink lg:block" to={`/projects/${project.id}/board`}>{project.name}</Link><ChevronRight size={14} className="hidden lg:block" /></>}<b className="truncate font-semibold text-ink">{pageTitle}</b></nav>
        <span className="flex-1" />
        <Button variant="secondary" className="hidden! h-9! w-[300px] justify-start! gap-2! border-line! bg-surface-2! px-3! text-sm! text-ink-3! xl:inline-flex!" onClick={() => { setQuery(''); setSearchOpen(true) }}><Search size={16} /><span className="flex-1 text-left">Search projects and tasks</span><kbd className="rounded border border-line bg-surface px-1 text-[10px]">Ctrl</kbd><kbd className="rounded border border-line bg-surface px-1 text-[10px]">K</kbd></Button>
        <IconButton className="xl:hidden!" icon={<Search size={18} />} label="Search projects and tasks" onClick={() => setSearchOpen(true)} />
        <Tooltip content="Notifications"><span className="relative"><IconButton icon={<Bell size={18} />} label={`${unread} unread notifications`} onClick={() => setNotificationsOpen(true)} />{unread > 0 && <span aria-hidden="true" className="pointer-events-none absolute top-0 right-0 grid size-4 place-items-center rounded-full bg-negative text-[9px] font-bold text-primary-ink">{unread}</span>}</span></Tooltip>
        <Dropdown trigger={<Button variant="ghost" className="h-auto! gap-2! p-1!" aria-label="Account menu"><Avatar name={state.profile.name || session.user?.name || 'Account'} /><span className="hidden flex-col text-left lg:flex"><b className="text-[12.5px] leading-4">{state.profile.name || session.user?.name}</b><span className="text-[11px] leading-[14px] text-ink-3">{state.profile.role}</span></span><ChevronDown size={14} className="hidden text-ink-3 lg:block" /></Button>} items={[{ id: 'profile', label: 'Profile and notifications', onSelect: () => navigate('/profile') }, { id: 'logout', label: 'Log out', icon: <LogOut size={14} />, onSelect: () => { void logout().then(() => navigate('/login')).catch(error => setAccountError(error.message)) } }]} />
      </header>
      {accountError && <div role="alert" className="bg-negative-soft px-8 py-3 text-negative">{accountError}</div>}
      <main id="workspace-content" tabIndex={-1} className="min-h-0 min-w-0 flex-1 overflow-auto outline-none [&_:focus-visible]:outline-gold-ink!">
        <div className={`mx-auto w-full max-w-[1440px] ${containedProjectView ? "h-full min-h-0" : "min-h-full"}`}>
        {!state.ready ? state.error ? <EmptyState title="Could not load workspace" description={state.error} icon={<CircleHelp size={22} />} action={<Button onClick={() => void initializeWorkspace(requestedWorkspaceId)}>Retry</Button>} /> : <div role="status" aria-label="Loading workspace" className="grid gap-5 p-8"><Skeleton className="h-9 w-64" /><Skeleton className="h-40 w-full" /><Skeleton className="h-64 w-full" /></div> : <Outlet />}
        </div>
      </main>
    </div>
    <Modal open={searchOpen} onOpenChange={setSearchOpen} title="Search" description="Find projects and tasks in your workspace." size="lg">
      <Input ref={searchRef} autoFocus aria-label="Search projects and tasks" placeholder="Search projects and tasks…" value={query} onChange={event => setQuery(event.target.value)} />
      <div className="max-h-[55dvh] overflow-y-auto">
        <p className="mb-2 text-cap font-semibold tracking-wide text-ink-3 uppercase">Projects</p>
        {matchingProjects.map(item => <Link key={item.id} to={`/projects/${item.id}/board`} onClick={() => setSearchOpen(false)} className="flex items-center gap-3 rounded-control p-3 hover:bg-surface-2"><span className="grid size-8 place-items-center rounded-control text-[10px] font-bold text-primary-ink" style={{ backgroundColor: item.color }}>{item.key}</span><span>{item.name}</span><ChevronRight size={14} className="ml-auto text-ink-3" /></Link>)}
        <p className="mt-4! mb-2 text-cap font-semibold tracking-wide text-ink-3 uppercase">Tasks</p>
        {matchingTasks.slice(0, 15).map(task => <Link key={task.id} to={taskLink(task)} onClick={() => setSearchOpen(false)} className="flex items-center gap-3 rounded-control p-3 text-sm hover:bg-surface-2"><span className="font-mono text-cap text-ink-3">{task.reference}</span><span className="min-w-0 truncate">{task.title}</span></Link>)}
        {!matchingProjects.length && !matchingTasks.length && <EmptyState title="No results" description="Try a different project name, task title or reference." />}
      </div>
    </Modal>
    <Drawer open={notificationsOpen} onOpenChange={setNotificationsOpen} title="Notifications" side="right" size="md" description={`${unread} unread notifications`}>
      <div className="flex flex-wrap items-center justify-between gap-2"><Button variant={unreadOnly ? 'secondary' : 'primary'} size="sm" onClick={() => setUnreadOnly(false)}>All</Button><Button variant={unreadOnly ? 'primary' : 'secondary'} size="sm" onClick={() => setUnreadOnly(true)}>Unread <Badge>{unread}</Badge></Button><Button className="ml-auto!" variant="ghost" size="sm" onClick={() => updateWorkspace(draft => { draft.notifications.forEach(item => { item.read = true }) })}>Mark all as read</Button></div>
      {state.notifications.filter(item => !unreadOnly || !item.read).map(item => <button key={item.id} type="button" onClick={() => { updateWorkspace(draft => { draft.notifications.find(notification => notification.id === item.id)!.read = true }); navigate(item.reference ? taskLink(item) : `/projects/${item.projectId}/expenses`); setNotificationsOpen(false) }} className={`flex gap-3 rounded-card border border-line p-4 text-left ${item.read ? 'bg-surface' : 'bg-info-soft/40'}`}>
        {item.authorId ? <Avatar name={state.members.find(member => member.id === item.authorId)?.name ?? 'Team member'} /> : <TriangleAlert size={20} className="shrink-0 text-warning" />}
        <span className="flex-1 text-sm">{item.text}<span className="mt-1 block text-cap text-ink-3">{item.time}</span></span>{!item.read && <span className="mt-1 size-1.5 shrink-0 rounded-full bg-info" />}
      </button>)}
      {unreadOnly && unread === 0 && <EmptyState title="You’re all caught up" description="No unread notifications." />}
    </Drawer>
  </div>
}
