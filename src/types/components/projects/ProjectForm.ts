import type { Project, ProjectValues, WorkspaceMember } from "../../api/apiTypes";

export type ProjectFormProps = {
  project: Project | null
  members: WorkspaceMember[]
  onSubmit: (values: ProjectValues) => Promise<void>
  onCancel: () => void
  onSubmittingChange: (isSubmitting: boolean) => void
}
