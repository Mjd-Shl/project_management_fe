import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import type { Project, ProjectValues, WorkspaceMember } from '../types'
import { ProjectForm } from './ProjectForm'

type ProjectDialogProps = {
  project: Project | null
  members: WorkspaceMember[]
  onClose: () => void
  onSubmit: (values: ProjectValues) => Promise<void>
}

export function ProjectDialog({ project, members, onClose, onSubmit }: ProjectDialogProps) {
  const dialogRef = useRef<HTMLElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const closeRef = useRef(onClose)
  submittingRef.current = isSubmitting
  closeRef.current = onClose

  useEffect(() => {
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialogRef.current?.querySelector<HTMLElement>('[autofocus]')?.focus()
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !submittingRef.current) closeRef.current()
      if (event.key !== 'Tab') return
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
      if (!focusable?.length) { event.preventDefault(); dialogRef.current?.focus(); return }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && (document.activeElement === first || !dialogRef.current?.contains(document.activeElement))) {
        event.preventDefault(); last.focus()
      } else if (!event.shiftKey && (document.activeElement === last || !dialogRef.current?.contains(document.activeElement))) {
        event.preventDefault(); first.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      previousFocus.current?.focus()
    }
  }, [])

  return (
    <div
      className="fixed inset-0 z-10 grid place-items-center overflow-y-auto bg-slate-950/45 p-6 backdrop-blur-sm max-sm:items-end max-sm:p-0"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose()
      }}
    >
      <section
        ref={dialogRef}
        className="max-h-[min(90vh,790px)] w-full max-w-[550px] overflow-y-auto rounded-2xl border border-white/60 bg-white shadow-2xl max-sm:max-h-[93vh] max-sm:rounded-b-none"
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-dialog-title"
      >
        <header className="flex items-start justify-between border-b border-slate-200 px-6 py-5 max-sm:px-5">
          <div>
            <p className="mb-1.5 text-[9px] font-bold tracking-[0.12em] text-slate-400">{project ? 'PROJECT SETTINGS' : 'NEW WORKSPACE PROJECT'}</p>
            <h2 className="m-0 text-xl font-bold tracking-tight text-slate-800" id="project-dialog-title">{project ? 'Edit project' : 'Create a project'}</h2>
          </div>
          <button className="-mr-1 -mt-1 grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-violet-500 disabled:opacity-50" type="button" onClick={onClose} aria-label="Close dialog" disabled={isSubmitting}>
            <X size={19} />
          </button>
        </header>
        <ProjectForm
          key={project?.id ?? 'new'}
          project={project}
          members={members}
          onSubmit={onSubmit}
          onCancel={onClose}
          onSubmittingChange={setIsSubmitting}
        />
      </section>
    </div>
  )
}
