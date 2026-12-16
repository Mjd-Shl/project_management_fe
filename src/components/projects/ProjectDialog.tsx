import { useState } from 'react';
import type { ProjectDialogProps } from "../../types/components/projects/ProjectDialog";
import { ProjectForm } from './ProjectForm';
import { Modal } from '../ui/Modal';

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
