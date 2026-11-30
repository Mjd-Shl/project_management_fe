import { HttpResponse } from 'msw'
import { z } from 'zod'
import { db } from '../db'
import { body, endpoint, noContent, ok, paginate, refuse, requireProject } from '../helpers'
const expenseInput = z.object({ description: z.string().trim().min(1), amount: z.number().finite().nonnegative(), date: z.iso.date() })
function expense(id: string) { return db.expenses.find(expense => expense.id === id) ?? refuse(404, 'NOT_FOUND', 'Expense not found.') }
export const expenseHandlers = [
  endpoint('get', '/api/v1/projects/{projectId}/expenses', ({ params, request }) => {
    requireProject(String(params.projectId))
    return HttpResponse.json(paginate(request, db.expenses.filter(expense => expense.projectId === params.projectId)))
  }),
  endpoint('post', '/api/v1/projects/{projectId}/expenses', async ({ params, request }) => {
    const project = requireProject(String(params.projectId))
    const created = { ...await body(request, expenseInput), id: crypto.randomUUID(), projectId: project.id }
    db.expenses.push(created)
    return ok(created)
  }),
  endpoint('patch', '/api/v1/expenses/{expenseId}', async ({ params, request }) => {
    const existing = expense(String(params.expenseId))
    Object.assign(existing, await body(request, expenseInput))
    return ok(existing)
  }),
  endpoint('delete', '/api/v1/expenses/{expenseId}', ({ params }) => {
    const existing = expense(String(params.expenseId))
    db.expenses.splice(db.expenses.indexOf(existing), 1)
    return noContent()
  }),
]
