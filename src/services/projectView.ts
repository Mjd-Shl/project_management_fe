import { useParams, useSearchParams } from 'react-router-dom'
import { today, useWorkspace } from './workspaceStore'
import type { Task } from './workspaceStore'

export function filterProjectTasks(tasks: Task[], projectId: string, params: URLSearchParams) {
  const query = params.get('q')?.trim().toLowerCase() ?? ''
  return tasks.filter(task => task.projectId === projectId && (!query || `${task.title} ${task.reference}`.toLowerCase().includes(query))
    && (!params.get('assignee') || task.assigneeIds.includes(params.get('assignee')!))
    && (!params.get('label') || task.labels.includes(params.get('label')!))
    && (!params.get('priority') || task.priority === params.get('priority'))
    && (!params.get('due') || (params.get('due') === 'overdue' ? task.columnId !== 'done' && !!task.dueDate && task.dueDate < today() : params.get('due') === 'today' ? task.dueDate === today() : !task.dueDate)))
}
export function useProjectView() {
  const state = useWorkspace()
  const { projectId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const project = state.projects.find(item => item.id === projectId)
  const tasks = filterProjectTasks(state.tasks, projectId, params)
  function filter(key: string, value: string) { setParams(current => { if (value) current.set(key, value); else current.delete(key); return current }, { replace: true }) }
  return { state, project, projectId, tasks, params, filter, columns: state.columns.filter(column => !column.projectId || column.projectId === projectId) }
}
