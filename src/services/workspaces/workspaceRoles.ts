import type { WorkspaceRole } from "../../types/api/apiTypes";
import type { WorkspaceAction } from "../../types/workspaces";

const managementRoles = ['OWNER', 'ADMIN'] as const

const allowed: Record<WorkspaceAction, readonly WorkspaceRole[]> = {
  rename: managementRoles,
  invite: managementRoles,
  delete: ['OWNER'],
}

/** Whether the given workspace role may perform the action. The server is
 *  still the authority; this only decides what the UI offers. The backend
 *  does not expose the caller's role yet, so an absent role falls back to
 *  the most restricted (read-only) view instead of crashing. */
export function can(role: WorkspaceRole | undefined, action: WorkspaceAction): boolean {
  return role !== undefined && allowed[action].includes(role)
}

export function roleLabel(role: WorkspaceRole): string {
  return role.charAt(0) + role.slice(1).toLowerCase()
}
