import type { projectSchema } from "../schemas/projects/projectSchema";
import type { Project, ProjectValues, WorkspaceMember, WorkspacePermissions } from "./api/apiTypes";
import type { z } from "zod";

export type NavigationProjects = { workspaceId: string; projects: Project[] };

export type UpdateNavigationProjects = (
  workspaceId: string,
  projects: Project[],
) => void;

export type ProjectsResponse = { projects: Project[]; permissions: WorkspacePermissions };

export type ArchiveUndoToastProps = {
  projectName: string
  onUndo: () => void
  onExpire: () => void
}

export type ProjectCardProps = {
  project: Project
  canEdit: boolean
  canArchive: boolean
  isBusy: boolean
  onEdit: (project: Project, opener: HTMLElement) => void
  onArchive: (project: Project) => void
}

export type ProjectDialogTarget = Project | null;

export type ProjectDialogProps = {
  project: ProjectDialogTarget
  members: WorkspaceMember[]
  opener: HTMLElement | null
  onClose: () => void
  onSubmit: (values: ProjectValues) => Promise<void>
}

export type ProjectFormProps = {
  project: ProjectDialogTarget
  members: WorkspaceMember[]
  onSubmit: (values: ProjectValues) => Promise<void>
  onCancel: () => void
  onSubmittingChange: (isSubmitting: boolean) => void
}

type ProjectListSharedProps = {
  loading: boolean
  error: string
  showArchived: boolean
  search: string
}

export type ProjectsListStateProps = ProjectListSharedProps & {
  canCreate: boolean
  onRetry: () => void
  onCreate: (opener: HTMLElement) => void
}

export type ProjectsToolbarProps = ProjectListSharedProps & {
  projectCount: number
  canViewArchived: boolean
  onShowArchivedChange: (show: boolean) => void
  onSearchChange: (search: string) => void
}

export type ProjectFormValues = z.infer<typeof projectSchema>
