import type { components } from '../schema'
import type { BoardTask } from '../../types/board'
type S = components['schemas']
export function createSeed() {
  const members: S['Member'][] = [
    { id: 'ali', name: 'Ali Hammoud', avatarUrl: null },
    { id: 'maya', name: 'Maya Khoury', avatarUrl: null },
    { id: 'omar', name: 'Omar Haddad', avatarUrl: null },
  ]
  const projects: Omit<S['Project'], 'openTaskCount' | 'progress'>[] = [{ id: 'website-redesign', name: 'Website redesign', key: 'WEB', color: '#6965db', description: 'Redesign the Atlas Studio portfolio and improve the client enquiry experience.', members, archived: false }]
  const columns: S['Column'][] = ['Backlog', 'In progress', 'Review', 'Done'].map((name, position) => ({ id: `column-${position}`, projectId: projects[0].id, name, position, isDone: position === 3 }))
  const tasks: (S['Task'] & Partial<BoardTask>)[] = ['Audit existing pages', 'Interview clients', 'Map navigation', 'Design homepage', 'Build design tokens', 'Create project gallery', 'Write studio story', 'Build enquiry form', 'Check accessibility', 'Review mobile layouts', 'Optimize images', 'Launch website'].map((title, i) => ({ id: `task-${i + 1}`, projectId: projects[0].id, title, description: `${title} for the Atlas Studio website launch.`, columnId: columns[Math.floor(i / 3)].id, assigneeId: members[i % 3].id, dueDate: `2026-12-${String(i + 1).padStart(2, '0')}`, reference: `WEB-${18 + i}`, priority: (['high', 'medium', 'low'] as const)[i % 3], labels: [i % 2 ? 'Frontend' : 'Design'], assigneeIds: [members[i % 3].id], checklist: i % 3 === 0 ? [{ id: `check-${i}-1`, text: 'Prepare', done: true }, { id: `check-${i}-2`, text: 'Review', done: false }] : [] }))
  return {
    session: { active: true, userId: 'ali', role: (import.meta.env.VITE_MOCK_ROLE === 'Viewer' ? 'Viewer' : 'Member') as 'Member' | 'Viewer' },
    comments: [{ id: 'comment-1', taskId: 'task-1', authorId: 'maya', body: 'The page inventory is ready for review.', createdAt: '2026-11-27T09:00:00Z' }] as S['Comment'][],
    workspace: { id: 'atlas-studio', name: 'Atlas Studio' } satisfies S['Workspace'], members, projects, columns, tasks,
    budgets: [{ id: 'budget-1', projectId: projects[0].id, amount: 15000, currency: 'USD' }] as S['Budget'][],
    expenses: [
      { id:'expense-1',projectId:projects[0].id,description:'User research incentives',amount:450,date:'2026-11-25',category:'other',status:'pending',createdById:'ali',currency:'USD',receipt:null },
      { id:'expense-2',projectId:projects[0].id,description:'Font license',amount:120,date:'2026-11-26',category:'software',status:'approved',createdById:'maya',currency:'USD',receipt:null },
      { id:'expense-3',projectId:projects[0].id,description:'Client meeting travel',amount:2700,date:'2026-12-02',category:'travel',status:'pending',createdById:'maya',currency:'USD',receipt:null },
      { id:'expense-4',projectId:projects[0].id,description:'Duplicate subscription',amount:999,date:'2026-12-03',category:'software',status:'rejected',createdById:'ali',currency:'USD',receipt:null },
      { id:'expense-5',projectId:projects[0].id,description:'Equipment supplies',amount:5000,date:'2026-12-04',category:'equipment',status:'approved',createdById:'ali',currency:'USD',receipt:null },
    ] as S['Expense'][],
  }
}
