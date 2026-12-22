import type { Budget, Project, Workspace, WorkspaceMember } from "./api/apiTypes";
import type { BoardColumn, BoardTask } from "./board";
import type { ReactNode } from "react";

export type WorkspaceInvitationResult = { invited: number; failed: string[] };

export type WorkspaceDashboardTask = {
  task: BoardTask;
  project: Project;
  column: BoardColumn;
};

export type WorkspaceBudgetSummary = {
  project: Project;
  budget: Budget;
  approved: number;
  pendingCount: number;
};

export type WorkspaceSwitcherProps = { currentId: string; currentName?: string };

export type ResourceBase<T> = {
  data: T | null;
  error: string;
  loading: boolean;
};

export type Resource<T> = ResourceBase<T> & {
  retry: () => void;
};

export type ResourceState<T> = ResourceBase<T> & {
  key: string;
};

export type PanelProps = {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
};

export type LoadingPanelProps = { rows?: number };

export type ErrorPanelProps = {
  message: string;
  onRetry: () => void;
};

export type FullPageErrorProps = ErrorPanelProps & {
  retrying: boolean;
};

export type StatCardProps = {
  label: string;
  value: number;
  loading: boolean;
  error: string;
  onRetry: () => void;
};

export type TaskRowProps = {
  item: WorkspaceDashboardTask;
  memberById: Map<string, WorkspaceMember>;
  dateLabel: string;
  dashboardPath: string;
};

export type WorkspaceHomeContentProps = { workspaceId: string };

export type SettingsShellProps = {
  workspaceId: string;
  workspaceName?: string;
  children: ReactNode;
};

export type NameSectionProps = { workspace: Workspace; onRenamed: () => Promise<void> };

export type DangerSectionProps = { workspace: Workspace };

export interface WorkspacesState {
  /** Every workspace the signed-in user belongs to. */
  workspaces: Workspace[]
  /** True while the list is being (re)fetched. */
  loading: boolean
  /** True once the list has been fetched successfully at least once. */
  loaded: boolean
  /** A human-readable message when the last fetch failed, otherwise "". */
  error: string
  /** Refetch the list, e.g. after creating, renaming or deleting one. */
  reload: () => Promise<void>
}

export type WorkspaceAction = 'rename' | 'delete' | 'invite'
