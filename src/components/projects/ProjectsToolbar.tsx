import { Search, X } from '../../assets/icons/index';
import type { ProjectsToolbarProps } from "../../types/components/projects/ProjectsToolbar";

export function ProjectsToolbar({
  loading,
  pageError,
  projectCount,
  showArchived,
  canViewArchived,
  search,
  onShowArchivedChange,
  onSearchChange,
}: ProjectsToolbarProps) {
  return (
    <div className="projects-toolbar">
      <div className="result-count">
        {loading
          ? 'Loading projects…'
          : pageError
            ? 'Project count unavailable'
            : `${projectCount} ${projectCount === 1 ? 'project' : 'projects'}`}
      </div>
      <div className="toolbar-controls">
        {canViewArchived && (
          <label className="archive-toggle">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(event) => onShowArchivedChange(event.target.checked)}
            />
            <span className="toggle-track"><span /></span>
            <span>Show archived</span>
          </label>
        )}
        <label className="search-field">
          <Search size={16} />
          <input
            type="search"
            placeholder="Search projects"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            aria-label="Search projects"
          />
          {search && (
            <button type="button" aria-label="Clear search" onClick={() => onSearchChange('')}>
              <X size={14} />
            </button>
          )}
        </label>
      </div>
    </div>
  )
}
