import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { Bell, Building2, LockKeyhole, Trash2, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { workspaceSettingsSchema } from '../services/workspaceSchema'
import { updateWorkspace, useWorkspace } from '../services/workspaceStore'

export default function WorkspaceSettingsPage() {
  const state = useWorkspace()
  const navigate = useNavigate()
  const [confirmation, setConfirmation] = useState('')
  const editable = ['Owner', 'Admin'].includes(state.profile.role)
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof workspaceSettingsSchema>>({ resolver: zodResolver(workspaceSettingsSchema), defaultValues: { name: state.workspace.name, slug: state.workspace.slug } })
  const submit = handleSubmit(values => { updateWorkspace(draft => { draft.workspace.name = values.name }); toast.success('Workspace name updated') })
  const base = `/w/${state.workspace.id}`
  return <div className="flex flex-col gap-5 px-4 pt-6 pb-10 sm:px-8 sm:pt-7">
    <header><h1 className="text-title font-semibold tracking-[-.02em]">Settings</h1><p className="mt-1 text-sm text-ink-3">Workspace settings for {state.workspace.name}</p></header>
    <div className="grid items-start gap-6 lg:grid-cols-[210px_minmax(0,760px)]"><nav aria-label="Settings sections" className="flex flex-wrap gap-1 lg:flex-col"><Link className="flex items-center gap-2 rounded-control bg-gold-soft px-3 py-2 text-sm font-medium text-gold-ink" to={`${base}/settings`}><Building2 size={16} />Workspace</Link><Link className="flex items-center gap-2 rounded-control px-3 py-2 text-sm text-ink-3 hover:bg-surface-3" to={`${base}/members`}><Users size={16} />Members</Link><Link className="flex items-center gap-2 rounded-control px-3 py-2 text-sm text-ink-3 hover:bg-surface-3" to="/profile"><Bell size={16} />Profile and notifications</Link></nav>
      <div className="flex flex-col gap-5"><section className="overflow-hidden rounded-card border border-line bg-surface shadow-card"><h2 className="border-b border-line px-5 py-4 text-body font-semibold">General</h2><div className="flex flex-col gap-6 p-5"><form onSubmit={submit} className="flex items-start gap-3" noValidate><div className="flex-1"><Input label="Workspace name" readOnly={!editable} {...register('name')} error={errors.name?.message} helperText={!editable ? 'Only owners and admins can rename the workspace.' : undefined} /></div>{editable && <Button type="submit" variant="secondary" className="mt-[26px]">Save</Button>}</form><div><p className="mb-1.5 text-sm font-medium text-ink-2">Workspace URL</p><div className="flex h-9 items-center gap-1 rounded-control border border-line-strong bg-surface-2 px-3 text-body"><span className="text-ink-3">taskline.app/</span><b className="font-medium">{state.workspace.slug}</b><LockKeyhole size={14} className="ml-auto text-ink-3" /></div></div><div><p className="mb-2 text-sm font-medium text-ink-2">Your role</p><div className="flex flex-wrap items-center gap-2"><Badge variant="primary">{state.profile.role}</Badge><span className="text-sm text-ink-3">You can manage members, projects, budgets and this workspace.</span></div></div></div></section>
        {state.profile.role === 'Owner' && <section className="overflow-hidden rounded-card border border-negative/25 bg-surface shadow-card"><h2 className="border-b border-negative/20 px-5 py-4 text-body font-semibold text-negative">Danger zone</h2><div className="flex flex-col gap-4 p-5"><div><h3 className="text-body font-semibold">Delete this workspace</h3><p className="mt-1 text-sm text-ink-3">Deletes {state.projects.length} projects, {state.tasks.length} tasks, every comment and file. This can’t be undone.</p></div><Input label={`Type ${state.workspace.name} to confirm`} placeholder={state.workspace.name} value={confirmation} onChange={event => setConfirmation(event.target.value)} /><Button variant="danger" className="self-start" disabled={confirmation !== state.workspace.name} onClick={() => { updateWorkspace(draft => { draft.projects = []; draft.tasks = []; draft.expenses = []; draft.invitations = []; draft.workspace = { id: '', name: '', slug: '' } }); navigate('/onboarding'); toast.success('Workspace deleted') }}><Trash2 size={16} />Delete workspace</Button></div></section>}
      </div>
    </div>
  </div>
}
