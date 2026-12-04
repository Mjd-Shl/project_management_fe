import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { LockKeyhole, Mail, RefreshCw, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import type { z } from 'zod'
import { Avatar } from '../components/ui/Avatar'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Modal } from '../components/ui/Modal'
import { Select } from '../components/ui/Select'
import { invitationSchema } from '../services/workspaceSchema'
import { updateWorkspace, useWorkspace } from '../services/workspaceStore'
import type { Person, Role } from '../services/workspaceStore'

export default function MembersPage() {
  const state = useWorkspace()
  const [inviteOpen, setInviteOpen] = useState(false)
  const [removing, setRemoving] = useState<Person | null>(null)
  const canManage = ['Owner', 'Admin'].includes(state.profile.role)
  const { register, handleSubmit, reset, setError, formState: { errors } } = useForm<z.infer<typeof invitationSchema>>({ resolver: zodResolver(invitationSchema), defaultValues: { emails: '', role: 'Member' } })
  const submit = handleSubmit(values => {
    const emails = [...new Set(values.emails.split(/[,;\s]+/).filter(Boolean).map(email => email.toLowerCase()))]
    if (emails.some(email => state.members.some(member => member.email.toLowerCase() === email))) { setError('emails', { message: 'One of these people is already in the workspace.' }); return }
    updateWorkspace(draft => { emails.forEach(email => {
      const existing = draft.invitations.find(invite => invite.email === email)
      if (existing) Object.assign(existing, { status: 'Pending', role: values.role, expires: 'In 7 days' })
      else draft.invitations.push({ id: crypto.randomUUID(), email, role: values.role, status: 'Pending', expires: 'In 7 days' })
    }) })
    setInviteOpen(false); reset(); toast.success(`${emails.length === 1 ? 'Invitation' : 'Invitations'} sent`)
  })
  const th = 'px-5 py-3 text-left text-cap font-medium text-ink-3'
  const td = 'px-5 py-4 text-sm'
  return <div className="flex flex-col gap-5 px-4 pt-6 pb-10 sm:px-8 sm:pt-7">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-title font-semibold tracking-[-.02em]">Members</h1><p className="mt-1 text-sm text-ink-3">{state.members.length} people in {state.workspace.name}</p></div>{canManage && <Button onClick={() => setInviteOpen(true)}><UserPlus size={16} />Invite people</Button>}</header>
    <section className="overflow-x-auto rounded-card border border-line bg-surface shadow-card"><table className="w-full min-w-[680px]"><thead className="border-b border-line bg-surface-2"><tr>{['Name', 'Role', 'Projects', 'Joined', ''].map((title, i) => <th key={i} className={th} scope="col">{title || <span className="sr-only">Actions</span>}</th>)}</tr></thead><tbody>{state.members.map(member => <tr key={member.id} className="border-b border-line last:border-0"><td className={td}><span className="flex items-center gap-3"><Avatar name={member.name} color={member.color} /><span><b className="font-medium">{member.name}</b>{member.id === 'mh' && <span className="text-cap text-ink-3"> (you)</span>}<small className="mt-0.5 block text-cap text-ink-3">{member.email}</small></span></span></td><td className={td}>{member.role === 'Owner' ? <span className="flex items-center gap-1.5"><Badge variant="primary">Owner</Badge><LockKeyhole size={14} className="text-ink-3" /></span> : canManage && (state.profile.role === 'Owner' || member.role !== 'Admin') ? <Select aria-label={`Role for ${member.name}`} value={member.role} options={['Admin', 'Member', 'Viewer'].filter(role => state.profile.role === 'Owner' || role !== 'Admin').map(role => ({ value: role, label: role }))} onChange={event => { updateWorkspace(draft => { draft.members.find(item => item.id === member.id)!.role = event.target.value as Role }); toast.success('Role updated') }} /> : <Badge>{member.role}</Badge>}</td><td className={td}>{state.projects.filter(project => project.memberIds.includes(member.id)).length}</td><td className={`${td} text-ink-3`}>{member.joined}</td><td className={`${td} text-right`}>{canManage && member.role !== 'Owner' && (state.profile.role === 'Owner' || member.role !== 'Admin') && <Button variant="ghost" size="sm" onClick={() => setRemoving(member)}>Remove</Button>}</td></tr>)}</tbody></table></section>
    <section className="overflow-hidden rounded-card border border-line bg-surface shadow-card"><header className="px-5 py-4"><h2 className="text-body font-semibold">Pending invitations</h2><p className="mt-1 text-cap text-ink-3">Invitations last 7 days. Resend sends a fresh link and the old one stops working.</p></header><div className="overflow-x-auto"><table className="w-full min-w-[680px]"><thead className="border-y border-line bg-surface-2"><tr>{['Email', 'Role', 'Sent by', 'Expires', 'Actions'].map(title => <th key={title} className={th}>{title}</th>)}</tr></thead><tbody>{state.invitations.filter(invite => invite.status === 'Pending').map(invite => <tr key={invite.id} className="border-b border-line last:border-0"><td className={td}><span className="flex items-center gap-2"><Mail size={18} className="text-ink-3" />{invite.email}</span></td><td className={td}><Badge>{invite.role}</Badge></td><td className={td}>Omar Farah</td><td className={td}>{invite.expires}</td><td className={`${td} text-right`}>{canManage && <div className="flex justify-end gap-1"><Button variant="ghost" size="sm" onClick={() => { updateWorkspace(draft => { draft.invitations.find(item => item.id === invite.id)!.expires = 'In 7 days' }); toast.success('Fresh invitation link sent') }}><RefreshCw size={14} />Resend</Button><Button variant="ghost" size="sm" onClick={() => { updateWorkspace(draft => { draft.invitations.find(item => item.id === invite.id)!.status = 'Cancelled' }); toast.success('Invitation cancelled') }}>Cancel</Button></div>}</td></tr>)}</tbody></table></div></section>
    <Modal open={inviteOpen} onOpenChange={setInviteOpen} title={`Invite people to ${state.workspace.name}`} description="They get an email with a link that lasts 7 days." footer={<><Button variant="secondary" onClick={() => setInviteOpen(false)}>Cancel</Button><Button type="submit" form="invite-people">Send invitation</Button></>}>
      <form id="invite-people" onSubmit={submit} noValidate className="flex flex-col gap-4"><Input label="Emails" placeholder="sara@northwind.io, tim@example.com" {...register('emails')} error={errors.emails?.message} helperText="Separate multiple emails with commas." /><Select label="Role" options={['Member', 'Viewer', ...(state.profile.role === 'Owner' ? ['Admin'] : [])].map(role => ({ value: role, label: role }))} {...register('role')} helperText="Only owners can invite admins." /></form>
    </Modal>
    <Modal open={!!removing} onOpenChange={open => { if (!open) setRemoving(null) }} title={`Remove ${removing?.name ?? 'member'}?`} description="They will lose workspace access and be unassigned from tasks." footer={<><Button variant="secondary" onClick={() => setRemoving(null)}>Cancel</Button><Button variant="danger" onClick={() => { if (!removing) return; updateWorkspace(draft => { draft.members = draft.members.filter(member => member.id !== removing.id); draft.projects.forEach(project => { project.memberIds = project.memberIds.filter(id => id !== removing.id) }); draft.tasks.forEach(task => { task.assigneeIds = task.assigneeIds.filter(id => id !== removing.id) }) }); setRemoving(null); toast.success('Member removed') }}>Remove member</Button></>}><p className="text-sm text-ink-3">This person can be invited again later.</p></Modal>
  </div>
}
