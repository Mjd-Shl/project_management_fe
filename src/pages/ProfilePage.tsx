import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bell, Building2, LogOut, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar } from '../components/ui/Avatar'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Checkbox } from '../components/ui/Checkbox'
import { Input } from '../components/ui/Input'
import { logout } from '../services/authSession'
import { updateWorkspace, useWorkspace } from '../services/workspaceStore'

export default function ProfilePage() {
  const state = useWorkspace()
  const navigate = useNavigate()
  const [name, setName] = useState(state.profile.name)
  const [error, setError] = useState('')
  const base = `/w/${state.workspace.id}`
  return <div className="flex flex-col gap-5 px-4 pt-6 pb-10 sm:px-8 sm:pt-7"><header><h1 className="text-title font-semibold tracking-[-.02em]">Profile and notifications</h1><p className="mt-1 text-sm text-ink-3">Your account in every workspace</p></header>
    <div className="grid items-start gap-6 lg:grid-cols-[210px_minmax(0,760px)]"><nav aria-label="Settings sections" className="flex flex-wrap gap-1 lg:flex-col"><Link className="flex items-center gap-2 rounded-control px-3 py-2 text-sm text-ink-3 hover:bg-surface-3" to={`${base}/settings`}><Building2 size={16} />Workspace</Link><Link className="flex items-center gap-2 rounded-control px-3 py-2 text-sm text-ink-3 hover:bg-surface-3" to={`${base}/members`}><Users size={16} />Members</Link><Link className="flex items-center gap-2 rounded-control bg-gold-soft px-3 py-2 text-sm font-medium text-gold-ink" to="/profile"><Bell size={16} />Profile and notifications</Link></nav>
      <div className="flex flex-col gap-5"><section className="rounded-card border border-line bg-surface shadow-card"><h2 className="border-b border-line px-5 py-4 text-body font-semibold">Profile</h2><div className="flex flex-col gap-6 p-5"><div className="flex items-center gap-3"><Avatar name={state.profile.name} size="lg" /><div><b className="text-body font-semibold">{state.profile.name}</b><p className="mt-1 text-sm text-ink-3">{state.profile.role} of {state.workspace.name} · member since March 2025</p></div></div><form noValidate onSubmit={event => { event.preventDefault(); if (!name.trim()) { setError('Enter your full name.'); return } if (name.trim().length > 100) { setError('Use 100 characters or fewer.'); return } setError(''); updateWorkspace(draft => { draft.profile.name = name.trim(); const me = draft.members.find(member => member.id === 'mh'); if (me) me.name = name.trim() }); toast.success('Profile saved') }} className="flex items-start gap-3"><div className="flex-1"><Input label="Full name" autoComplete="name" value={name} onChange={event => setName(event.target.value)} error={error} /></div><Button variant="secondary" type="submit" className="mt-[26px]">Save</Button></form><Input label="Email" value={state.profile.email} readOnly helperText="Your email can’t be changed." /></div></section>
        <section className="rounded-card border border-line bg-surface shadow-card"><h2 className="border-b border-line px-5 py-4 text-body font-semibold">Notifications</h2><div className="flex items-center justify-between gap-4 border-b border-line p-5"><div><h3 className="text-body font-semibold">Email notifications</h3><p className="mt-1 text-sm text-ink-3">Assignments, mentions, invitations and budget alerts.</p></div><Checkbox variant="switch" label="" aria-label="Email notifications" checked={state.profile.emailDigest} onChange={event => { updateWorkspace(draft => { draft.profile.emailDigest = event.target.checked }); toast.success(`Email notifications turned ${event.target.checked ? 'on' : 'off'}`) }} /></div><div className="flex items-center justify-between gap-4 p-5"><div><h3 className="text-body font-semibold">In-app notifications</h3><p className="mt-1 text-sm text-ink-3">Always on. They appear in the bell at the top of every page.</p></div><Badge>Always on</Badge></div></section>
        <section className="rounded-card border border-line bg-surface shadow-card"><h2 className="border-b border-line px-5 py-4 text-body font-semibold">Session</h2><div className="flex items-center justify-between gap-4 p-5"><div><h3 className="text-body font-semibold">Log out</h3><p className="mt-1 text-sm text-ink-3">Logs you out on this device.</p></div><Button variant="secondary" onClick={() => { void logout().then(() => navigate('/login')).catch(error => toast.error(error.message)) }}><LogOut size={16} />Log out</Button></div></section>
      </div>
    </div>
  </div>
}
