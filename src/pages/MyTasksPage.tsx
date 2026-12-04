import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '../components/ui/Badge'
import { Checkbox } from '../components/ui/Checkbox'
import { EmptyState } from '../components/ui/EmptyState'
import { Select } from '../components/ui/Select'
import { dateLabel, taskLink, today, updateWorkspace, useWorkspace } from '../services/workspaceStore'

export default function MyTasksPage() {
  const state = useWorkspace()
  const [projectId, setProjectId] = useState('all')
  const [showDone, setShowDone] = useState(false)
  const tasks = state.tasks.filter(task => task.assigneeIds.includes('mh') && (projectId === 'all' || task.projectId === projectId) && (showDone || task.columnId !== 'done'))
  const groups = [{ name: 'Overdue', tasks: tasks.filter(task => task.columnId !== 'done' && task.dueDate && task.dueDate < today()), color: 'text-negative' }, { name: 'Today', tasks: tasks.filter(task => task.columnId !== 'done' && task.dueDate === today()), color: 'text-gold-ink' }, { name: 'Upcoming', tasks: tasks.filter(task => task.columnId !== 'done' && task.dueDate > today()), color: 'text-ink' }, { name: 'No due date', tasks: tasks.filter(task => task.columnId !== 'done' && !task.dueDate), color: 'text-ink' }, { name: 'Completed', tasks: tasks.filter(task => task.columnId === 'done'), color: 'text-positive' }]
  return <div className="flex flex-col gap-5 px-4 pt-6 pb-10 sm:px-8 sm:pt-7">
    <div className="flex flex-wrap items-end gap-3"><div className="flex-1"><h1 className="text-title font-semibold tracking-[-.02em]">My Tasks</h1><p className="mt-1 text-sm text-ink-3">Your work across {state.workspace.name}, ordered by due date.</p></div><Select aria-label="Filter by project" value={projectId} onChange={event => setProjectId(event.target.value)} options={[{ value: 'all', label: 'All projects' }, ...state.projects.filter(project => !project.archived).map(project => ({ value: project.id, label: project.name }))]} /><Checkbox label="Show completed" checked={showDone} onChange={event => setShowDone(event.target.checked)} /></div>
    {groups.filter(group => group.tasks.length).map(group => <section key={group.name} className="overflow-hidden rounded-card border border-line bg-surface shadow-card"><header className="flex items-center gap-2 px-5 py-3.5"><h2 className={`text-body font-semibold ${group.color}`}>{group.name}</h2><Badge>{group.tasks.length}</Badge></header>{group.tasks.sort((a, b) => a.dueDate.localeCompare(b.dueDate)).map(task => {
      const project = state.projects.find(item => item.id === task.projectId)
      return <div key={task.id} className="grid min-h-[52px] grid-cols-[18px_minmax(0,1fr)_auto] items-center gap-3 border-t border-line px-5 py-2 text-[13.5px] hover:bg-surface-2 lg:grid-cols-[18px_64px_minmax(0,1fr)_auto_96px_120px]">
        <Checkbox label="" aria-label={`Complete ${task.reference}`} checked={task.columnId === 'done'} onChange={event => updateWorkspace(draft => { draft.tasks.find(item => item.id === task.id)!.columnId = event.target.checked ? 'done' : 'todo' })} />
        <span className="hidden font-mono text-cap text-ink-3 lg:block">{task.reference}</span>
        <Link to={taskLink(task)} className={`min-w-0 truncate font-medium hover:text-info ${task.columnId === 'done' ? 'text-ink-3 line-through' : ''}`}>{task.title}<span className="mt-0.5 block text-cap font-normal text-ink-3 lg:hidden">{task.reference} · {project?.name}</span></Link>
        <span className="hidden items-center gap-1.5 rounded-sm border border-line bg-surface-2 px-2 py-0.5 text-cap text-ink-2 lg:inline-flex"><span className="size-2 rounded-sm" style={{ backgroundColor: project?.color }} />{project?.name}</span>
        <span className="hidden text-right lg:block"><Badge variant={task.priority}>{task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}</Badge></span>
        <span className={`text-right text-cap ${group.name === 'Overdue' ? 'text-negative' : 'text-ink-3'}`}>{dateLabel(task.dueDate)}</span>
      </div>
    })}</section>)}
    {!tasks.length && <EmptyState title="You’re all caught up" description="Tasks assigned to you will appear here." />}
  </div>
}
