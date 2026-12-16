import type { ReactNode } from "react";
import type { Workspace } from "../../api/apiTypes";

export type SettingsShellProps = {
  workspaceId: string;
  workspaceName?: string;
  children: ReactNode;
};

export type NameSectionProps = { workspace: Workspace; onRenamed: () => Promise<void> };

export type DangerSectionProps = { workspace: Workspace };
