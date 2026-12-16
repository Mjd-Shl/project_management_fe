import type { Project } from "../../api/apiTypes";

export type ProjectCardProps = {
  project: Project
  canEdit: boolean
  canArchive: boolean
  isBusy: boolean
  onEdit: (project: Project, opener: HTMLElement) => void
  onArchive: (project: Project) => void
}
