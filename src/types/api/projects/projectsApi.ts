import type { Project, WorkspacePermissions } from "../apiTypes";

export type ProjectsResponse = { projects: Project[]; permissions: WorkspacePermissions };
