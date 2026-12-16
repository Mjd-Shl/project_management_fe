import type { Project, ProjectValues, WorkspaceMember } from "../../api/apiTypes";

export type ProjectDialogProps = {
  project: Project | null
  members: WorkspaceMember[]
  opener: HTMLElement | null
  onClose: () => void
  onSubmit: (values: ProjectValues) => Promise<void>
}
