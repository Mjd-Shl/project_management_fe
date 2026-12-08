import { z } from 'zod'

export const projectDraftSchema = z.object({
  name: z.string().trim().min(1, 'Enter a project name.').max(100),
  key: z.string().regex(/^[A-Z][A-Z0-9]{1,4}$/, 'Use 2–5 capital letters or numbers, starting with a letter.'),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  description: z.string().max(2000),
  memberIds: z.array(z.string()),
  budget: z.string().refine(value => !value || Number.isFinite(Number(value)) && Number(value) > 0, 'Enter an amount greater than zero.'),
  currency: z.enum(['USD', 'EUR']),
})
export type ProjectDraft = z.infer<typeof projectDraftSchema>
export const expenseSchema = z.object({
  amount: z.string().refine(value => /^\d+(\.\d{1,2})?$/.test(value) && Number(value) > 0 && Number.isSafeInteger(Math.round(Number(value) * 100)), 'Enter a positive amount with no more than two decimal places.'),
  category: z.enum(['Software', 'Contractors', 'Hardware', 'Travel', 'Marketing', 'Other']),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date.').refine(value => Number.isFinite(Date.parse(value + 'T12:00:00Z')) && new Date(value + 'T12:00:00Z').toISOString().slice(0, 10) === value, 'Choose a valid date.'),
  description: z.string().trim().min(1, 'Describe the expense.').max(1000),
})
export type ExpenseDraft = z.infer<typeof expenseSchema>
export const workspaceSettingsSchema = z.object({ name: z.string().trim().min(1, 'Enter a workspace name.').max(100), slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens.') })
export const invitationSchema = z.object({ emails: z.string().trim().min(1, 'Enter at least one email.').refine(value => value.split(/[,;\s]+/).filter(Boolean).every(email => z.email().safeParse(email).success), 'Enter valid email addresses, separated by commas.'), role: z.enum(['Admin', 'Member', 'Viewer']) })
