import { Archive, ArrowUpRight, Pencil } from 'lucide-react'
import type { Project } from '../types/apiTypes'
import { Link } from 'react-router-dom'
import { Avatar } from './ui/Avatar'
import { IconButton } from './ui/IconButton'

type ProjectCardProps = {
  project: Project
  canEdit: boolean
  canArchive: boolean
  isBusy: boolean
  onEdit: (project: Project, opener: HTMLElement) => void
  onArchive: (project: Project) => void
}

export function ProjectCard({
  project,
  canEdit,
  canArchive,
  isBusy,
  onEdit,
  onArchive,
}: ProjectCardProps) {
  return (
    <article className="project-card">
      <div className="card-topline">
        <span className="project-mark" style={{ backgroundColor: project.color }} aria-hidden="true">
          {project.name.trim().slice(0, 1).toUpperCase()}
        </span>
        <span className="project-key">{project.key}</span>
        {(canEdit || canArchive) && !project.archived && (
          <div className="card-actions">
            {canEdit && (
              <IconButton
                type="button"
                className="icon-button"
                size="sm"
                variant="ghost"
                icon={<Pencil size={16} />}
                label={`Edit ${project.name}`}
                title="Edit project"
                onClick={(event) => onEdit(project, event.currentTarget)}
              />
            )}
            {canArchive && (
              <IconButton
                type="button"
                className="icon-button"
                size="sm"
                variant="ghost"
                icon={<Archive size={16} />}
                label={`Archive ${project.name}`}
                title="Archive project"
                disabled={isBusy}
                onClick={() => onArchive(project)}
              />
            )}
          </div>
        )}
      </div>

      <div className="card-title-row">
        <h3><Link to={`/projects/${encodeURIComponent(project.id)}/board`}>{project.name}</Link></h3>
        <ArrowUpRight size={17} className="card-arrow" aria-hidden="true" />
      </div>
      {project.description && <p className="project-description">{project.description}</p>}

      <div className="progress-block">
        <div className="progress-label">
          <span>Project progress</span>
          <strong>{Math.round(project.progress)}%</strong>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-label={`${project.name} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(project.progress)}
        >
          <span style={{ width: `${project.progress}%`, backgroundColor: project.color }} />
        </div>
        <span className="open-tasks">{project.openTaskCount} open tasks</span>
      </div>

      <footer className="card-footer">
        <div className="avatar-stack" aria-label={`${project.members.length} project members`}>
          {project.members.slice(0, 4).map((member) => (
            <span key={member.id} title={member.name}>
            <Avatar
              name={member.name}
              src={member.avatarUrl ?? undefined}
              size="md"
              className="avatar avatar-small"
            />
            </span>
          ))}
          {project.members.length > 4 && (
            <span className="avatar avatar-small avatar-overflow">
              +{project.members.length - 4}
            </span>
          )}
          {project.members.length === 0 && <span className="no-members">No members</span>}
        </div>
        {project.archived && <span className="archived-badge">Archived</span>}
      </footer>
    </article>
  )
}
