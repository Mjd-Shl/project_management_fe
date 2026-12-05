import { z } from 'zod'
import { db } from '../db'
import { body, endpoint, ok, refuse, requireProject } from '../helpers'
const budgetInput = z.object({ amount: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER), currency: z.string().regex(/^[A-Z]{3}$/) })
export const budgetHandlers = [
  endpoint('get', '/api/v1/projects/{projectId}/budget', ({ params }) => {
    const project = requireProject(String(params.projectId))
    return ok(db.budgets.find(budget => budget.projectId === project.id) ?? refuse(404, 'NOT_FOUND', 'Budget not found.'))
  }),
  endpoint('put', '/api/v1/projects/{projectId}/budget', async ({ params, request }) => {
    const project = requireProject(String(params.projectId))
    const input = await body(request, budgetInput)
    const budget = db.budgets.find(budget => budget.projectId === project.id)
    if (budget) { Object.assign(budget, input); return ok(budget) }
    const created = { ...input, id: crypto.randomUUID(), projectId: project.id }
    db.budgets.push(created)
    return ok(created)
  }),
]
