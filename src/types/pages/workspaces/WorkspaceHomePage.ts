import type { ReactNode } from "react";
import type { WorkspaceMember } from "../../api/apiTypes";
import type { WorkspaceDashboardTask } from "../../api/workspaces/workspaceDashboardApi";

export type Resource<T> = {
  data: T | null;
  error: string;
  loading: boolean;
  retry: () => void;
};

export type ResourceState<T> = {
    key: string;
    data: T | null;
    error: string;
    loading: boolean;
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
