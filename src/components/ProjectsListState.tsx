import { Archive, Plus } from 'lucide-react'
import { Button } from './ui/Button'
import { EmptyState } from './ui/EmptyState'

type ProjectsListStateProps = {
  loading: boolean
  error: string
  showArchived: boolean
  search: string
  canCreate: boolean
  onRetry: () => void
  onCreate: (opener: HTMLElement) => void
}

export function ProjectsListState({
  loading,
  error,
  showArchived,
  search,
  canCreate,
  onRetry,
  onCreate,
}: ProjectsListStateProps) {
  if (error) {
    return (
      <div className="page-alert" role="alert">
        <div>
          <strong>We couldn’t load your workspace.</strong>
          <p>{error}</p>
        </div>
        <Button
          className="button button-quiet"
          variant="secondary"
          onClick={onRetry}
          disabled={loading}
        >
          {loading ? 'Retrying…' : 'Retry'}
        </Button>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="loading-state" role="status">
        <span className="large-spinner" />
        <strong>Loading your projects</strong>
        <span>Connecting to your workspace…</span>
      </div>
    )
  }

  const title = showArchived
    ? 'No archived projects'
    : search
      ? 'No matching projects'
      : 'No projects yet'
  const description = showArchived
    ? 'Archived projects will appear here.'
    : search
      ? 'Try another search term.'
      : 'Create a project to give your team a place to plan and collaborate.'

  return (
    <EmptyState
      className="empty-state"
      headingLevel={2}
      icon={<Archive size={23} />}
      title={title}
      description={description}
      action={
        !showArchived && !search && canCreate ? (
          <Button
            className="button button-primary"
            onClick={(event) => onCreate(event.currentTarget)}
          >
            <Plus size={17} /> Create your first project
          </Button>
        ) : undefined
      }
    />
  )
}
