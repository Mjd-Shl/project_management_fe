import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createDesignWorkspace } from '../src/apis/mocks/designData'
import { acceptInvitation, addTask, findInvitation, getWorkspace, resetWorkspace, updateWorkspace } from '../src/services/workspaceStore'
import { filterProjectTasks } from '../src/services/projectView'
import { expenseSchema, invitationSchema, projectDraftSchema } from '../src/services/workspaceSchema'

beforeEach(() => resetWorkspace(createDesignWorkspace()))
afterEach(() => resetWorkspace())

describe('shared workspace state', () => {
  it.each(['maya@atlasstudio.co', '', undefined, null])('rejects invitation acceptance by a different or missing identity: %j', email => {
    expect(acceptInvitation('invite-sara', email)).toBe(false)
    expect(findInvitation('invite-sara')?.status).toBe('Pending')
  })
  it('allows only the matching invited identity and rejects repeated acceptance', () => {
    expect(acceptInvitation('mock-invite-token', ' SARA@NORTHWIND.IO ')).toBe(true)
    expect(findInvitation('invite-sara')?.status).toBe('Accepted')
    expect(acceptInvitation('invite-sara', 'sara@northwind.io')).toBe(false)
  })
  it('checks the current invitation at action time and rejects cancelled or missing invitations', () => {
    updateWorkspace(draft => { draft.invitations.find(invite => invite.id === 'invite-sara')!.email = 'changed@example.com' })
    expect(acceptInvitation('invite-sara', 'sara@northwind.io')).toBe(false)
    updateWorkspace(draft => { draft.invitations.find(invite => invite.id === 'invite-sara')!.status = 'Cancelled' })
    expect(acceptInvitation('invite-sara', 'changed@example.com')).toBe(false)
    expect(acceptInvitation('missing', 'sara@northwind.io')).toBe(false)
  })
  it('starts with the design projects, budgets and member data', () => {
    const state = getWorkspace()
    expect(state.projects.filter(project => !project.archived)).toHaveLength(4)
    expect(state.members).toHaveLength(6)
    expect(state.projects[0]).toMatchObject({ key: 'WEB', open: 10, done: 9, budget: { amount: 24000, approved: 14850, pending: 2300 } })
  })
  it('generates unique references and updates project counts when adding tasks', () => {
    const first = addTask('website-redesign', 'First task')!
    const second = addTask('website-redesign', 'Second task')!
    expect(first.reference).not.toBe(second.reference)
    expect(getWorkspace().projects[0].open).toBe(12)
    expect(addTask('missing', 'Not created')).toBeUndefined()
    expect(addTask('website-redesign', '  ')).toBeUndefined()
  })
  it('updates counts only on status transitions into or out of Done', () => {
    updateWorkspace(draft => { draft.tasks.find(task => task.reference === 'WEB-21')!.columnId = 'done' })
    expect(getWorkspace().projects[0]).toMatchObject({ open: 9, done: 10 })
    updateWorkspace(draft => { draft.tasks.find(task => task.reference === 'WEB-21')!.title = 'Renamed' })
    expect(getWorkspace().projects[0]).toMatchObject({ open: 9, done: 10 })
    updateWorkspace(draft => { draft.tasks.find(task => task.reference === 'WEB-21')!.columnId = 'todo' })
    expect(getWorkspace().projects[0]).toMatchObject({ open: 10, done: 9 })
  })
  it('adjusts project counts on task deletion', () => {
    updateWorkspace(draft => { draft.tasks = draft.tasks.filter(task => task.reference !== 'WEB-21') })
    expect(getWorkspace().projects[0].open).toBe(9)
  })
  it('combines search, assignee, label and priority filters without mutating tasks', () => {
    const state = getWorkspace()
    const tasks = filterProjectTasks(state.tasks, 'website-redesign', new URLSearchParams({ q: 'pricing', assignee: 'ls', label: 'Design', priority: 'high' }))
    expect(tasks.map(task => task.reference)).toEqual(['WEB-21'])
    expect(filterProjectTasks(state.tasks, 'mobile-app', new URLSearchParams({ q: 'pricing' }))).toEqual([])
    expect(state.tasks.length).toBeGreaterThan(15)
  })
  it('clears workspace data on reset', () => {
    resetWorkspace()
    expect(getWorkspace()).toMatchObject({ ready: false, projects: [], tasks: [], members: [] })
  })
})

describe('product form validation', () => {
  it.each(['0', '-1', '0.001', 'Infinity', 'NaN', '1e20', ''])('rejects invalid money: %s', amount => {
    expect(expenseSchema.safeParse({ amount, category: 'Software', date: '2026-12-04', description: 'Hosting' }).success).toBe(false)
  })
  it('accepts exact cents and rejects impossible dates', () => {
    expect(expenseSchema.safeParse({ amount: '0.01', category: 'Software', date: '2026-12-04', description: 'Hosting' }).success).toBe(true)
    expect(expenseSchema.safeParse({ amount: '1', category: 'Software', date: '2026-02-31', description: 'Hosting' }).success).toBe(false)
  })
  it('validates invitation lists and project keys', () => {
    expect(invitationSchema.safeParse({ emails: 'a@example.com, invalid', role: 'Member' }).success).toBe(false)
    expect(invitationSchema.safeParse({ emails: 'a@example.com, b@example.com', role: 'Viewer' }).success).toBe(true)
    expect(projectDraftSchema.safeParse({ name: 'Client hub', key: 'CH', color: '#1F72A8', description: '', memberIds: [], budget: '', currency: 'USD' }).success).toBe(true)
    expect(projectDraftSchema.safeParse({ name: 'Client hub', key: 'bad-key', color: '#1F72A8', description: '', memberIds: [], budget: '', currency: 'USD' }).success).toBe(false)
  })
})
