import type { Project } from "../../types/api/apiTypes"
import type { MockProject } from "../../types/api/mocks"
import { createSeed } from './data'
export const db = createSeed()
export function resetDb() { Object.assign(db, createSeed()) }
export function projectView(project: MockProject): Project {
  const tasks = db.tasks.filter(task => task.projectId === project.id && !task.archived)
  const done = tasks.filter(task => db.columns.some(column => column.id === task.columnId && column.isDone)).length
  return { ...project, openTaskCount: tasks.length - done, progress: tasks.length ? Math.round(done / tasks.length * 100) : 0 }
}
