import { useState } from 'react'
import type { Project, ProjectValues, WorkspaceMember } from '../types/apiTypes'
import { ProjectForm } from './ProjectForm'
import { Modal } from './ui/Modal'

type ProjectDialogProps = {
  project: Project | null
  members: WorkspaceMember[]
  opener: HTMLElement | null
  onClose: () => void
  onSubmit: (values: ProjectValues) => Promise<void>
}

export function ProjectDialog({ project, members, opener, onClose, onSubmit }: ProjectDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)

  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open && !isSubmitting) onClose()
      }}
      title={project ? 'Edit project' : 'Create a project'}
      eyebrow={project ? 'PROJECT SETTINGS' : 'NEW WORKSPACE PROJECT'}
      closeLabel="Close dialog"
      closeDisabled={isSubmitting}
      restoreFocusTo={opener}
      size="md"
      className="project-dialog"
      overlayClassName="dialog-backdrop"
      headerClassName="dialog-header"
      contentClassName="!gap-0 !overflow-visible !p-0"
    >
      <ProjectForm
        key={project?.id ?? 'new'}
        project={project}
        members={members}
        onSubmit={onSubmit}
        onCancel={onClose}
        onSubmittingChange={setIsSubmitting}
      />
    </Modal>
  )
}
