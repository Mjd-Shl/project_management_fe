import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FolderKanban, Plus, Search } from 'lucide-react'
import { toast } from 'sonner'
import { ProjectCard } from '../components/ProjectCard'
import { ProjectDialog } from '../components/ProjectDialog'
import { Button } from '../components/ui/Button'
import { Checkbox } from '../components/ui/Checkbox'
import { EmptyState } from '../components/ui/EmptyState'
import { Input } from '../components/ui/Input'
import { updateWorkspace, useWorkspace } from '../services/workspaceStore'
import type { WorkspaceProject } from '../services/workspaceStore'
import type { ProjectDraft } from '../services/workspaceSchema'

export default function ProjectsPage() {
  const state = useWorkspace()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const editing = state.projects.find(project => project.id === params.get('edit'))
  const dialogOpen = params.has('new') || !!editing
  const editable = state.profile.role !== 'Viewer'
  const active = state.projects.filter(project => !project.archived).length
  const projects = state.projects.filter(project => (!project.archived || showArchived) && `${project.name} ${project.key}`.toLowerCase().includes(search.trim().toLowerCase()))
  function close() { setParams(current => { current.delete('new'); current.delete('edit'); return current }, { replace: true }) }
  function archive(project: WorkspaceProject) {
    updateWorkspace(draft => { draft.projects.find(item => item.id === project.id)!.archived = !project.archived })
    toast.success(`${project.name} ${project.archived ? 'restored' : 'archived'}`, { action: { label: 'Undo', onClick: () => updateWorkspace(draft => { draft.projects.find(item => item.id === project.id)!.archived = project.archived }) } })
    close()
  }
  function save(values: ProjectDraft) {
    if (state.projects.some(project => project.id !== editing?.id && project.key === values.key)) throw new Error('A project with this key already exists.')
    const budget = values.budget ? { amount: Number(values.budget), currency: values.currency, approved: editing?.budget?.approved ?? 0, pending: editing?.budget?.pending ?? 0 } : null
    updateWorkspace(draft => {
      if (editing) Object.assign(draft.projects.find(project => project.id === editing.id)!, { ...values, budget })
      else draft.projects.push({ id: crypto.randomUUID(), name: values.name, key: values.key, description: values.description, color: values.color, memberIds: values.memberIds, budget, open: 0, done: 0, archived: false })
    })
    toast.success(editing ? 'Project updated' : 'Project created')
  }

  return <div className="flex flex-col gap-5 px-4 pt-6 pb-10 sm:px-8 sm:pt-7">
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex-1"><h1 className="m-0 text-title font-semibold tracking-[-.02em]">Projects</h1><p className="mt-1 text-sm text-ink-3">{active} active {active === 1 ? 'project' : 'projects'} in {state.workspace.name}</p></div>
      <div className="relative w-full sm:w-60"><Search size={16} className="pointer-events-none absolute top-2.5 left-3 z-10 text-ink-3" /><Input aria-label="Search projects" placeholder="Search projects" className="pl-9" value={search} onChange={event => setSearch(event.target.value)} /></div>
      <Checkbox variant="switch" label="Show archived" checked={showArchived} onChange={event => setShowArchived(event.target.checked)} />
      {editable && <Button onClick={() => setParams({ new: '1' })}><Plus size={16} />New project</Button>}
    </div>
    <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 min-[1200px]:grid-cols-3">{projects.map(project => <ProjectCard key={project.id} project={project} canEdit={editable} members={state.members} onEdit={() => setParams({ edit: project.id })} onArchive={() => archive(project)} />)}</div>
    {!projects.length && <EmptyState icon={<FolderKanban size={22} />} title={search ? 'No matching projects' : 'No projects yet'} description={search ? 'Try another project name or key.' : 'Create your first project to start planning together.'} action={!search && editable && <Button onClick={() => setParams({ new: '1' })}><Plus size={16} />New project</Button>} />}
    {editable && dialogOpen && <ProjectDialog key={editing?.id ?? 'new'} project={editing ?? null} canSetBudget={["Owner", "Admin"].includes(state.profile.role)} members={state.members} onClose={close} onSubmit={save} onArchive={editing ? () => archive(editing) : undefined} />}
  </div>
}
