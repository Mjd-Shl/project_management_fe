import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { IconButton } from '../../components/ui/IconButton'
import { useProjectView } from '../../services/projectView'
import { dateLabel, taskLink, today, updateWorkspace } from '../../services/workspaceStore'

export default function CalendarPage() {
  const { state, tasks, projectId, project } = useProjectView()
  const location = useLocation()
  const [month, setMonth] = useState(() => new Date(today() + 'T12:00:00').getMonth())
  const [year, setYear] = useState(() => new Date(today() + 'T12:00:00').getFullYear())
  const first = new Date(year, month, 1)
  const startOffset = (first.getDay() + 6) % 7
  const days = Math.ceil((startOffset + new Date(year, month + 1, 0).getDate()) / 7) * 7
  const cells = Array.from({ length: days }, (_, index) => {
    const date = new Date(year, month, 1 - startOffset + index)
    const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    return { date, iso, tasks: tasks.filter(task => task.dueDate === iso) }
  })
  const inMonth = cells.filter(cell => cell.date.getMonth() === month && cell.tasks.length)
  const title = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(first)
  const editable = state.profile.role !== 'Viewer' && !project?.archived
  function move(offset: number) { const date = new Date(year, month + offset, 1); setMonth(date.getMonth()); setYear(date.getFullYear()) }
  return <div className="grid items-start gap-4 px-4 pt-5 pb-8 sm:px-8 min-[1280px]:grid-cols-[minmax(0,1fr)_280px]">
    <section className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
      <header className="flex flex-wrap items-center gap-1.5 border-b border-line px-3.5 py-3"><IconButton size="sm" icon={<ChevronLeft size={16} />} label="Previous month" onClick={() => move(-1)} /><IconButton size="sm" icon={<ChevronRight size={16} />} label="Next month" onClick={() => move(1)} /><h2 className="mx-2 text-h2 font-semibold" aria-live="polite">{title}</h2><Button size="sm" variant="secondary" onClick={() => { const date = new Date(today() + 'T12:00:00'); setMonth(date.getMonth()); setYear(date.getFullYear()) }}>Today</Button><span className="flex-1" /><Badge>Month</Badge></header>
      <div className="hidden sm:block"><div className="grid grid-cols-7 border-b border-line bg-surface-2">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => <span key={day} className="px-2.5 py-2 text-cap font-medium text-ink-3">{day}</span>)}</div><div className="grid grid-cols-7">{cells.map(cell => <div key={cell.iso} aria-label={cell.iso} className={`flex min-h-[118px] min-w-0 flex-col gap-1 border-r border-b border-line p-1.5 nth-[7n]:border-r-0 ${cell.date.getMonth() !== month ? 'bg-surface-2 text-ink-3' : ''} ${cell.iso === today() ? 'shadow-[inset_0_0_0_2px_var(--color-gold)]' : ''}`} onDragOver={event => { if (editable) event.preventDefault() }} onDrop={event => { event.preventDefault(); if (!editable) return; const id = event.dataTransfer.getData('text/plain'); updateWorkspace(draft => { const task = draft.tasks.find(item => item.id === id && item.projectId === projectId); if (task) task.dueDate = cell.iso }) }}><span className={`self-start rounded-full px-1 py-0.5 text-cap font-semibold ${cell.iso === today() ? 'bg-gold px-2 text-primary' : ''}`}>{cell.date.getDate()}</span>{cell.tasks.map(task => <Link key={task.id} to={taskLink(task)} state={{ from: location.pathname + location.search }} className={`truncate rounded-sm border-l-[3px] px-1.5 py-1 text-[11px] leading-[15px] ${task.priority === 'highest' || task.priority === 'high' ? 'border-negative bg-negative-soft text-negative' : task.priority === 'medium' ? 'border-gold bg-gold-soft text-gold-ink' : 'border-info bg-info-soft text-info'} ${task.columnId === 'done' ? 'opacity-60 line-through' : ''}`} title={task.title}><b>{task.reference}</b> {task.title}</Link>)}</div>)}</div></div>
      <div className="sm:hidden">{inMonth.length ? inMonth.map(cell => <section key={cell.iso} className="border-b border-line p-4 last:border-0"><h3 className="mb-2 text-sm font-semibold">{dateLabel(cell.iso)}{cell.iso === today() ? ' · Today' : ''}</h3>{cell.tasks.map(task => <Link key={task.id} to={taskLink(task)} state={{ from: location.pathname + location.search }} className="flex items-start gap-2 py-2 text-sm"><Badge variant={task.priority}>{task.reference}</Badge><span>{task.title}</span></Link>)}</section>) : <EmptyState title="No tasks due this month" description="Tasks with a due date will appear here." />}</div>
    </section>
    <section className="overflow-hidden rounded-card border border-line bg-surface shadow-card"><header className="border-b border-line px-5 py-4"><h2 className="text-body font-semibold">No due date</h2><p className="mt-1 text-cap text-ink-3">Drag onto a day to set a date</p></header><div className="flex flex-col gap-1 p-3">{tasks.filter(task => !task.dueDate).map(task => <Link key={task.id} to={taskLink(task)} state={{ from: location.pathname + location.search }} draggable={editable} onDragStart={event => event.dataTransfer.setData('text/plain', task.id)} className="flex flex-col gap-1 rounded-control p-2 text-sm hover:bg-surface-2"><span className="font-mono text-cap text-ink-3">{task.reference}</span>{task.title}</Link>)}</div></section>
  </div>
}
