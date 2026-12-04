import { Link } from 'react-router-dom'
import { Archive, MoreHorizontal, Pencil, RotateCcw } from 'lucide-react'
import { Badge } from './ui/Badge'
import { AvatarGroup } from './ui/AvatarGroup'
import { Button } from './ui/Button'
import { IconButton } from './ui/IconButton'
import { Dropdown } from './ui/Dropdown'
import { money } from '../services/workspaceStore'
import type { Person, WorkspaceProject } from '../services/workspaceStore'
import pattern from '../assets/project-pattern.svg'

export function ProjectCard({ project, members, onEdit, onArchive, canEdit = true }: { project: WorkspaceProject; members: Person[]; onEdit: () => void; onArchive: () => void; canEdit?: boolean }) {
  const progress = Math.round(project.done / Math.max(1, project.open + project.done) * 100)
  const budget = project.budget
  const spent = budget ? Math.round(budget.approved / budget.amount * 100) : 0
  const tone = spent >= 100 ? 'bg-negative' : spent >= 80 ? 'bg-warning-fill' : 'bg-positive'
  return <article className={`flex flex-col overflow-hidden rounded-card border border-line bg-surface shadow-card transition-shadow hover:shadow-raised ${project.archived ? 'opacity-75' : ''}`}>
    <div className="relative flex h-[76px] items-start justify-between px-3.5 py-3" style={{ backgroundColor: project.color }}>
      <img src={pattern} alt="" className="absolute inset-0 size-full object-cover" />
      <span className="relative inline-flex h-[22px] items-center rounded-sm bg-surface/20 px-2 text-[11.5px] font-bold tracking-[.06em] text-primary-ink">{project.key}</span>
      <Badge variant={project.archived ? 'neutral' : 'success'} className="relative bg-surface!">{project.archived ? 'Archived' : '● Active'}</Badge>
    </div>
    <div className="flex flex-1 flex-col gap-2 px-[18px] pt-4 pb-3.5">
      <Link to={`/projects/${project.id}/board`} className="text-h2 font-semibold hover:underline">{project.name}</Link>
      <p className="m-0 line-clamp-2 min-h-9 text-sm text-ink-3">{project.description}</p>
      <div className="mt-1.5 flex items-center justify-between gap-1 text-cap"><span className="text-ink-3">Progress</span><span><b>{progress}%</b><span className="text-ink-3"> · {project.open} open · {project.done} done</span></span></div>
      <div role="progressbar" aria-label={`${project.name} progress`} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-surface-3"><div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} /></div>
      <div className="mt-1.5 flex items-center justify-between gap-1 text-cap"><span className="text-ink-3">Budget</span>{budget ? <span><b className={spent >= 100 ? 'text-negative' : spent >= 80 ? 'text-warning' : 'text-positive'}>{spent}%</b><span className="text-ink-3"> of {money(budget.amount, budget.currency)} {budget.currency}</span></span> : <span className="text-ink-3">No budget set</span>}</div>
      <div className={`h-1.5 overflow-hidden rounded-full ${budget ? 'bg-surface-3' : 'bg-[repeating-linear-gradient(45deg,var(--color-surface-3)_0_4px,transparent_4px_8px)]'}`}>{budget && <div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.min(100, spent)}%` }} />}</div>
    </div>
    <footer className="flex items-center gap-2 border-t border-line bg-surface-2 py-3 pr-3.5 pl-[18px]">
      <AvatarGroup users={members.filter(member => project.memberIds.includes(member.id))} size="sm" max={4} />
      <span className="flex-1" />
      {canEdit && <Button variant="secondary" size="sm" onClick={project.archived ? onArchive : onEdit}>{project.archived ? <RotateCcw size={14} /> : <Pencil size={14} />}{project.archived ? 'Restore' : 'Edit'}</Button>}
      {canEdit && !project.archived && <Dropdown trigger={<IconButton size="sm" icon={<MoreHorizontal size={16} />} label={`Actions for ${project.name}`} />} items={[{ id: 'edit', label: 'Edit project', icon: <Pencil size={14} />, onSelect: onEdit }, { id: 'archive', label: 'Archive project', icon: <Archive size={14} />, danger: true, onSelect: onArchive }]} />}
    </footer>
  </article>
}
