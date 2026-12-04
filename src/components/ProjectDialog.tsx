import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Archive, Check } from 'lucide-react'
import { Modal } from './ui/Modal'
import { Input } from './ui/Input'
import { Textarea } from './ui/Textarea'
import { Select } from './ui/Select'
import { Checkbox } from './ui/Checkbox'
import { Button } from './ui/Button'
import { projectColors } from '../services/workspaceStore'
import type { Person, WorkspaceProject } from '../services/workspaceStore'
import { projectDraftSchema } from '../services/workspaceSchema'
import type { ProjectDraft } from '../services/workspaceSchema'

export function ProjectDialog({ project, members, onClose, onSubmit, onArchive, canSetBudget = true }: {
  project: WorkspaceProject | null; members: Person[]; onClose: () => void;
  onSubmit: (values: ProjectDraft) => Promise<void> | void; onArchive?: () => void; canSetBudget?: boolean;
}) {
  const { register, control, setValue, handleSubmit, setError, formState: { errors, isSubmitting, dirtyFields } } = useForm<ProjectDraft>({
    resolver: zodResolver(projectDraftSchema),
    defaultValues: { name: project?.name ?? '', key: project?.key ?? '', color: project?.color ?? projectColors[0], description: project?.description ?? '', memberIds: project?.memberIds ?? ['mh'], budget: project?.budget ? String(project.budget.amount) : '', currency: project?.budget?.currency ?? 'USD' },
  })
  const [color, memberIds] = useWatch({ control, name: ['color', 'memberIds'] })
  const submit = handleSubmit(async values => {
    try { await onSubmit(values); onClose() } catch (error) { setError('root', { message: error instanceof Error ? error.message : 'Could not save project.' }) }
  })

  return <Modal open onOpenChange={open => { if (!open && !isSubmitting) onClose() }} title={project ? 'Edit project' : 'New project'} description={project ? 'Changes save for everyone in the project.' : 'Projects get the columns To do, In progress, In review and Done.'} footer={<>
    {project && onArchive && <Button variant="ghost" className="mr-auto! text-negative!" onClick={onArchive}><Archive size={16} />{project.archived ? 'Restore project' : 'Archive project'}</Button>}
    <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
    <Button type="submit" form="project-form" loading={isSubmitting}>{project ? 'Save changes' : 'Create project'}</Button>
  </>}>
    <form id="project-form" onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div className="grid grid-cols-[minmax(0,1fr)_112px] gap-3 sm:grid-cols-[minmax(0,1fr)_150px]">
        <Input label="Name" {...register('name', { onChange: event => {
          if (!project && !dirtyFields.key) {
            const words = String(event.target.value).trim().split(/\s+/)
            setValue('key', (words.length > 1 ? words.map(word => word[0]).join('') : words[0]).replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 5))
          }
        } })} error={errors.name?.message} />
        <Input label="Key" {...register('key')} readOnly={!!project} maxLength={5} error={errors.key?.message} helperText={project ? 'Keys can’t change.' : '2–5 capital letters.'} />
      </div>
      <fieldset className="flex flex-col gap-2"><legend className="mb-2 text-sm font-medium text-ink-2">Colour</legend><div role="radiogroup" aria-label="Project colour" className="flex flex-wrap gap-2.5">{projectColors.map((value, index) => <button key={value} type="button" role="radio" tabIndex={color === value ? 0 : -1} aria-checked={color === value} aria-label={`Colour ${value}`} onClick={() => setValue('color', value)} onKeyDown={event => {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
        event.preventDefault()
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? projectColors.length - 1 : (index + (['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1) + projectColors.length) % projectColors.length
        setValue('color', projectColors[next])
        event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus()
      }} style={{ backgroundColor: value }} className={`grid size-7 place-items-center rounded-full text-primary-ink ${color === value ? 'ring-2 ring-primary ring-offset-2' : ''}`}>{color === value && <Check size={14} />}</button>)}</div></fieldset>
      <Textarea label="Description (optional)" rows={2} {...register('description')} error={errors.description?.message} />
      <fieldset><legend className="mb-2 text-sm font-medium text-ink-2">Members</legend><div className="grid grid-cols-2 gap-2 rounded-control border border-line p-3">{members.map(member => <Checkbox key={member.id} label={member.name} checked={memberIds.includes(member.id)} onChange={event => setValue('memberIds', event.target.checked ? [...memberIds, member.id] : memberIds.filter(id => id !== member.id))} />)}</div></fieldset>
      {canSetBudget && <div className="grid grid-cols-[100px_minmax(0,1fr)] items-start gap-2"><Select label="Currency" options={[{ value: 'USD', label: 'USD' }, { value: 'EUR', label: 'EUR' }]} {...register('currency')} /><Input label="Budget (optional)" inputMode="decimal" placeholder="No budget" {...register('budget')} error={errors.budget?.message} /></div>}
      {canSetBudget && <p className="m-0 text-cap text-ink-3">Only owners and admins can set the budget. Leave empty for no budget.</p>}
      {errors.root && <p role="alert" className="m-0 text-sm text-negative">{errors.root.message}</p>}
    </form>
  </Modal>
}
