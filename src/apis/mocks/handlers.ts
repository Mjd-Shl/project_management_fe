import { authHandlers } from './resources/auth'
import { workspaceHandlers } from './resources/workspaces'
import { projectHandlers } from './resources/projects'
import { columnHandlers } from './resources/columns'
import { taskHandlers } from './resources/tasks'
import { commentHandlers } from './resources/comments'
import { budgetHandlers } from './resources/budgets'
import { expenseHandlers } from './resources/expenses'
export const handlers = [...authHandlers, ...workspaceHandlers, ...projectHandlers, ...columnHandlers, ...taskHandlers, ...commentHandlers, ...budgetHandlers, ...expenseHandlers]
