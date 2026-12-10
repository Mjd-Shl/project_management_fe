import { createSeed } from './data'
import type { components } from '../schema'
export const db = createSeed()
export function resetDb() { Object.assign(db, createSeed()) }
export function projectView(project: typeof db.projects[number]): components['schemas']['Project'] {
  const tasks = db.tasks.filter(task => task.projectId === project.id && !task.archived)
  const done = tasks.filter(task => db.columns.some(column => column.id === task.columnId && column.isDone)).length
  const { workspaceId, ...rest } = project
  void workspaceId // internal mock field; the Project schema does not expose it
  return { ...rest, openTaskCount: tasks.length - done, progress: tasks.length ? Math.round(done / tasks.length * 100) : 0 }
}
