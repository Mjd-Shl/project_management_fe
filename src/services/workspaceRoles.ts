import type { WorkspaceRole } from '../types/apiTypes'

export type WorkspaceAction = 'rename' | 'delete' | 'invite'

const allowed: Record<WorkspaceAction, readonly WorkspaceRole[]> = {
  rename: ['OWNER', 'ADMIN'],
  invite: ['OWNER', 'ADMIN'],
  delete: ['OWNER'],
}

/** Whether the given workspace role may perform the action. The server is
 *  still the authority; this only decides what the UI offers. */
export function can(role: WorkspaceRole, action: WorkspaceAction): boolean {
  return allowed[action].includes(role)
}

export function roleLabel(role: WorkspaceRole): string {
  return role.charAt(0) + role.slice(1).toLowerCase()
}
