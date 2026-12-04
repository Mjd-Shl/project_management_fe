import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Check, CheckSquare, MessageSquare, MoreHorizontal, Paperclip, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { AvatarGroup } from '../../components/ui/AvatarGroup'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Dropdown } from '../../components/ui/Dropdown'
import { IconButton } from '../../components/ui/IconButton'
import { Input } from '../../components/ui/Input'
import { Modal } from '../../components/ui/Modal'
import { useProjectView } from '../../services/projectView'
import { addTask, dateLabel, taskLink, today, updateWorkspace } from '../../services/workspaceStore'

export default function BoardPage() {
  const { state, project, tasks, columns } = useProjectView()
  const location = useLocation()
  const [newColumn, setNewColumn] = useState(false)
  const [columnName, setColumnName] = useState('')
  const [columnError, setColumnError] = useState('')
  if (!project) return null
  const editable = state.profile.role !== 'Viewer' && !project.archived
  return <div className="flex flex-1 items-start gap-3 overflow-x-auto px-4 pt-5 pb-8 sm:px-8">
    {columns.map((column, index) => <section key={column.id} aria-label={column.name} className="flex w-[272px] shrink-0 flex-col rounded-card border border-line bg-surface-2" onDragOver={event => { if (editable) event.preventDefault() }} onDrop={event => { event.preventDefault(); if (!editable) return; const id = event.dataTransfer.getData('text/plain'); updateWorkspace(draft => { const task = draft.tasks.find(item => item.id === id && item.projectId === project.id); if (task) task.columnId = column.id }); toast.success(`Task moved to ${column.name}`) }}>
      <header className="flex h-11 items-center gap-2 pr-1.5 pl-3"><span className={`size-2 rounded-full ${['bg-ink-3', 'bg-info', 'bg-violet', 'bg-positive'][index % 4]}`} /><h2 className="text-sm font-semibold">{column.name}</h2><Badge>{tasks.filter(task => task.columnId === column.id).length}</Badge>{column.id === 'done' && <span className="inline-flex items-center gap-0.5 text-[10px] text-positive"><Check size={12} />Done column</span>}<span className="flex-1" />{editable && column.id !== 'done' && <Dropdown trigger={<IconButton size="sm" icon={<MoreHorizontal size={16} />} label={`Actions for ${column.name}`} />} items={[{ id: 'clear', label: 'Move tasks to To do', disabled: column.id === 'todo', onSelect: () => updateWorkspace(draft => { draft.tasks.filter(task => task.projectId === project.id && task.columnId === column.id).forEach(task => { task.columnId = 'todo' }) }) }]} />}</header>
      <div className="flex min-h-6 flex-col gap-2 px-2 pb-2">{tasks.filter(task => task.columnId === column.id).map(task => <article key={task.id} draggable={editable} onDragStart={event => event.dataTransfer.setData('text/plain', task.id)} className="relative rounded-control border border-line bg-surface p-3 shadow-card transition-shadow hover:shadow-raised">
        <div className="flex items-center justify-between gap-2"><span className="font-mono text-[11px] text-ink-3">{task.reference}</span><Badge variant={task.priority}>{task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}</Badge></div>
        <Link to={taskLink(task)} state={{ from: location.pathname + location.search }} className="mt-2 block text-[13.5px] leading-5 font-medium after:absolute after:inset-0 after:rounded-control focus-visible:after:outline-2 focus-visible:after:outline-gold-ink">{task.title}</Link>
        <div className="mt-2 flex flex-wrap gap-1">{task.labels.map(label => <Badge key={label} variant={label === 'Bug' ? 'danger' : label === 'Design' ? 'in-review' : label === 'Frontend' ? 'info' : 'neutral'}>{label}</Badge>)}</div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-ink-3">{task.dueDate && <span className={task.dueDate < today() && task.columnId !== 'done' ? 'rounded-sm bg-negative-soft px-1 text-negative' : ''}>{dateLabel(task.dueDate)}</span>}{task.checklist.length > 0 && <span className="inline-flex items-center gap-1"><CheckSquare size={13} />{task.checklist.filter(item => item.done).length}/{task.checklist.length}</span>}{task.comments.length > 0 && <span className="inline-flex items-center gap-1"><MessageSquare size={13} />{task.comments.length}</span>}{task.attachments.length > 0 && <span className="inline-flex items-center gap-1"><Paperclip size={13} />{task.attachments.length}</span>}<span className="flex-1" /><AvatarGroup users={state.members.filter(member => task.assigneeIds.includes(member.id))} size="sm" max={3} /></div>
        {editable && <div className="relative z-10 mt-1 flex justify-end"><Dropdown trigger={<IconButton size="sm" className="size-6!" icon={<MoreHorizontal size={13} />} label={`Move ${task.reference}`} />} items={columns.map(target => ({ id: target.id, label: `Move to ${target.name}`, disabled: target.id === task.columnId, onSelect: () => updateWorkspace(draft => { draft.tasks.find(item => item.id === task.id)!.columnId = target.id }) }))} /></div>}
      </article>)}</div>
      {editable && <form className="px-2 pb-2" onSubmit={event => { event.preventDefault(); const input = event.currentTarget.elements.namedItem('title') as HTMLInputElement; if (input.value.trim()) { addTask(project.id, input.value, column.id); input.value = ''; toast.success('Task added') } }}><Input name="title" aria-label={`Add a task to ${column.name}`} placeholder="Add a task… (Enter)" className="h-8! bg-transparent! text-sm" maxLength={250} /></form>}
    </section>)}
    {editable && <Button variant="ghost" className="min-w-32 justify-start! text-ink-3!" onClick={() => setNewColumn(true)}><Plus size={16} />Add column</Button>}
    <Modal open={newColumn} onOpenChange={setNewColumn} title="Add column" footer={<><Button variant="secondary" onClick={() => setNewColumn(false)}>Cancel</Button><Button type="submit" form="new-column">Add column</Button></>}><form id="new-column" onSubmit={event => { event.preventDefault(); if (!columnName.trim()) { setColumnError('Enter a column name.'); return } updateWorkspace(draft => { draft.columns.push({ id: crypto.randomUUID(), name: columnName.trim(), projectId: project.id }) }); setColumnName(''); setColumnError(''); setNewColumn(false) }}><Input autoFocus label="Column name" value={columnName} onChange={event => setColumnName(event.target.value)} error={columnError} maxLength={60} /></form></Modal>
  </div>
}
