import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { Check, CheckSquare, FileText, Link2, Plus, Send, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar } from '../../components/ui/Avatar'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Checkbox } from '../../components/ui/Checkbox'
import { Drawer } from '../../components/ui/Drawer'
import { EmptyState } from '../../components/ui/EmptyState'
import { IconButton } from '../../components/ui/IconButton'
import { Input } from '../../components/ui/Input'
import { Modal } from '../../components/ui/Modal'
import { Select } from '../../components/ui/Select'
import { Textarea } from '../../components/ui/Textarea'
import { useProjectView } from '../../services/projectView'
import { safeReturnPath } from '../../services/authSchema'
import { labelOptions, priorityOptions, updateWorkspace } from '../../services/workspaceStore'
import type { Task } from '../../services/workspaceStore'
import BoardPage from './BoardPage'

export default function TaskPanelPage() {
  const { state, project, columns } = useProjectView()
  const { reference } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const task = state.tasks.find(item => item.reference === reference && item.projectId === project?.id)
  const [comment, setComment] = useState('')
  const [checkText, setCheckText] = useState('')
  const [commentError, setCommentError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [activityTab, setActivityTab] = useState('All')
  const editable = state.profile.role !== 'Viewer' && !project?.archived
  const close = () => {
    const previous = safeReturnPath((location.state as { from?: string } | null)?.from)
    navigate(previous !== '/' && previous.startsWith(`/projects/${project?.id}/`) && !previous.includes('/tasks/') ? previous : `/projects/${project?.id}/board`, { replace: true })
  }
  function patch(values: Partial<Task>) { if (task && editable) updateWorkspace(draft => { Object.assign(draft.tasks.find(item => item.id === task.id)!, values) }) }
  if (!project) return null
  return <><BoardPage /><Drawer open onOpenChange={open => { if (!open) close() }} title={task?.reference ?? 'Task not found'} description={project.name}>
    {!task ? <EmptyState title="Task not found" description="This task may have been deleted." action={<Button variant="secondary" onClick={close}>Back to board</Button>} /> : <>
      <div className="flex items-center justify-between gap-2"><span className="inline-flex items-center gap-1 text-cap text-positive"><Check size={14} />All changes saved</span><div className="flex gap-1"><IconButton icon={<Link2 size={16} />} label="Copy task link" onClick={() => { void navigator.clipboard.writeText(window.location.href).then(() => toast.success('Task link copied')).catch(() => toast.error('Could not copy link')) }} />{editable && <IconButton icon={<Trash2 size={16} />} label="Delete task" onClick={() => setDeleting(true)} />}</div></div>
      <Input aria-label="Task title" defaultValue={task.title} readOnly={!editable} className="h-auto! border-transparent! px-0! text-title! leading-8! font-semibold focus:border-line!" maxLength={250} onBlur={event => { if (event.target.value.trim()) patch({ title: event.target.value.trim() }); else { event.target.value = task.title; toast.error('A task title is required') } }} />
      <div role="group" aria-label="Task status" className="flex flex-wrap gap-1.5">{columns.map(column => <Button key={column.id} size="sm" variant={task.columnId === column.id ? 'primary' : 'secondary'} aria-pressed={task.columnId === column.id} disabled={!editable} onClick={() => patch({ columnId: column.id })}>{column.name}</Button>)}</div>
      <dl className="grid grid-cols-[90px_minmax(0,1fr)] items-start gap-x-3 gap-y-4 text-sm sm:grid-cols-[112px_minmax(0,1fr)]">
        <dt className="pt-2 text-ink-3">Assignees</dt><dd className="flex flex-wrap gap-2">{task.assigneeIds.map(id => { const member = state.members.find(item => item.id === id); return member ? <span key={id} className="flex items-center gap-1.5 rounded-control border border-line bg-surface-2 px-2 py-1 text-cap"><Avatar name={member.name} size="sm" />{member.name}{editable && <button type="button" aria-label={`Unassign ${member.name}`} className="ml-1 text-ink-3" onClick={() => patch({ assigneeIds: task.assigneeIds.filter(item => item !== id) })}>×</button>}</span> : null })}{editable && <Select aria-label="Add assignee" value="" options={[{ value: '', label: '+ Add assignee' }, ...state.members.filter(member => member.role !== 'Viewer' && !task.assigneeIds.includes(member.id)).map(member => ({ value: member.id, label: member.name }))]} onChange={event => patch({ assigneeIds: [...task.assigneeIds, event.target.value] })} />}</dd>
        <dt className="pt-2 text-ink-3">Due date</dt><dd><Input aria-label="Task due date" type="date" value={task.dueDate} readOnly={!editable} onChange={event => patch({ dueDate: event.target.value })} /></dd>
        <dt className="pt-2 text-ink-3">Priority</dt><dd><Select aria-label="Task priority" value={task.priority} disabled={!editable} options={priorityOptions} onChange={event => patch({ priority: event.target.value as Task['priority'] })} /></dd>
        <dt className="pt-2 text-ink-3">Labels</dt><dd className="flex flex-wrap gap-1.5">{task.labels.map(label => <Badge key={label} variant="info">{label}{editable && <button type="button" aria-label={`Remove ${label} label`} onClick={() => patch({ labels: task.labels.filter(item => item !== label) })}>×</button>}</Badge>)}{editable && <Select aria-label="Add task label" value="" options={[{ value: '', label: '+ Add label' }, ...labelOptions.filter(label => !task.labels.includes(label)).map(label => ({ value: label, label }))]} onChange={event => patch({ labels: [...task.labels, event.target.value] })} />}</dd>
        <dt className="text-ink-3">Created</dt><dd className="flex items-center gap-2 text-cap text-ink-3"><Avatar name="Omar Farah" size="sm" />Omar Farah · Nov 18</dd>
      </dl>
      <section className="flex flex-col gap-2"><h3 className="text-[11px] font-semibold tracking-[.08em] text-ink-3 uppercase">Description</h3><Textarea aria-label="Task description" defaultValue={task.description} rows={6} readOnly={!editable} placeholder="Add a description…" onBlur={event => patch({ description: event.target.value })} /></section>
      <section className="flex flex-col gap-3"><header className="flex items-center justify-between"><h3 className="text-[11px] font-semibold tracking-[.08em] text-ink-3 uppercase">Checklist</h3><span className="text-cap text-ink-3">{task.checklist.filter(item => item.done).length} of {task.checklist.length}</span></header><div className="h-1.5 overflow-hidden rounded-full bg-surface-3"><span className="block h-full rounded-full bg-positive" style={{ width: `${task.checklist.length ? task.checklist.filter(item => item.done).length / task.checklist.length * 100 : 0}%` }} /></div>{task.checklist.map(item => <Checkbox key={item.id} label={item.text} checked={item.done} disabled={!editable} className={item.done ? 'opacity-70' : ''} onChange={event => patch({ checklist: task.checklist.map(check => check.id === item.id ? { ...check, done: event.target.checked } : check) })} />)}{editable && <form className="flex gap-2" onSubmit={event => { event.preventDefault(); if (checkText.trim()) { patch({ checklist: [...task.checklist, { id: crypto.randomUUID(), text: checkText.trim(), done: false }] }); setCheckText('') } }}><Input aria-label="New checklist item" placeholder="Add an item" value={checkText} onChange={event => setCheckText(event.target.value)} /><IconButton type="submit" icon={<Plus size={16} />} label="Add checklist item" /></form>}</section>
      <section className="flex flex-col gap-3"><header className="flex items-center justify-between"><h3 className="text-[11px] font-semibold tracking-[.08em] text-ink-3 uppercase">Attachments</h3><Badge>{task.attachments.length}</Badge></header><div className="grid gap-2 sm:grid-cols-2">{task.attachments.map(file => <div key={file.id} className="flex items-center gap-2 rounded-control border border-line p-3"><FileText size={22} className="shrink-0 text-info" /><span className="min-w-0"><b className="block truncate text-sm font-medium">{file.name}</b><small className="text-cap text-ink-3">{file.size}</small></span></div>)}</div>{editable && <div className="rounded-control border border-dashed border-line-strong bg-surface-2 p-4"><p className="mb-2 flex items-center gap-2 text-sm text-ink-3"><Upload size={16} />Attach a file up to 10 MB</p><Input type="file" aria-label="Attach files to task" multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.zip" onChange={event => { const files = Array.from(event.target.files ?? []); if (files.some(file => file.size > 10 * 1024 * 1024)) { toast.error('Each file must be 10 MB or smaller'); return } patch({ attachments: [...task.attachments, ...files.map(file => ({ id: crypto.randomUUID(), name: file.name, size: `${Math.max(1, Math.round(file.size / 1024))} KB` }))] }); toast.success('Attachments added') }} /></div>}</section>
      <section className="flex flex-col gap-4"><div className="flex gap-1 border-b border-line">{['All', 'Comments', 'Activity'].map(tab => <Button key={tab} variant="ghost" className={`rounded-none! ${activityTab === tab ? 'border-b-2! border-gold! text-ink!' : 'text-ink-3!'}`} onClick={() => setActivityTab(tab)}>{tab}{tab === 'Comments' && <Badge>{task.comments.length}</Badge>}</Button>)}</div>
        {activityTab !== 'Comments' && <p className="flex items-center gap-2 text-cap text-ink-3"><CheckSquare size={14} />Omar Farah created this task · Nov 18</p>}
        {activityTab !== 'Activity' && task.comments.map(item => <div key={item.id} className="flex gap-3"><Avatar name={state.members.find(member => member.id === item.authorId)?.name ?? state.profile.name} size="sm" /><div className="flex-1"><div className="flex items-center gap-2"><b className="text-sm font-semibold">{state.members.find(member => member.id === item.authorId)?.name ?? state.profile.name}</b><span className="text-cap text-ink-3">{item.time}</span>{editable && item.authorId === 'mh' && <IconButton className="ml-auto! size-6!" icon={<Trash2 size={12} />} label="Delete comment" onClick={() => patch({ comments: task.comments.filter(comment => comment.id !== item.id) })} />}</div><p className="mt-1 text-sm leading-5 text-ink-2">{item.text}</p></div></div>)}
        {editable && <form className="flex flex-col gap-2" onSubmit={event => { event.preventDefault(); if (!comment.trim()) { setCommentError('Write a comment first.'); return } patch({ comments: [...task.comments, { id: crypto.randomUUID(), authorId: 'mh', text: comment.trim(), time: 'Just now' }] }); setComment(''); setCommentError(''); toast.success('Comment posted') }}><Textarea label="Add a comment" placeholder="Write a comment…" value={comment} onChange={event => setComment(event.target.value)} error={commentError} rows={3} /><Button type="submit" className="self-end"><Send size={14} />Comment</Button></form>}
      </section>
    </>}
  </Drawer><Modal open={deleting} onOpenChange={setDeleting} title={`Delete ${task?.reference ?? 'task'}?`} description="The task and its comments will be removed." footer={<><Button variant="secondary" onClick={() => setDeleting(false)}>Cancel</Button><Button variant="danger" onClick={() => { updateWorkspace(draft => { draft.tasks = draft.tasks.filter(item => item.id !== task?.id) }); setDeleting(false); close(); toast.success('Task deleted') }}>Delete task</Button></>}><p className="text-sm text-ink-3">This action cannot be undone.</p></Modal></>
}
