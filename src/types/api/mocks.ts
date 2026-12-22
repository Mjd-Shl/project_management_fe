import type { components } from "./schema";
import type { Project, Task, WorkspaceRole } from "./apiTypes";
import type { BoardTaskChanges } from "../board";

export type UploadKind = "receipt" | "attachment";
export type MockRole = Capitalize<Lowercase<WorkspaceRole>>;
export type MockProject = Omit<Project, "openTaskCount" | "progress">;
export type MockTask = Task & BoardTaskChanges;
export type MockWorkspaceInvitation = components["schemas"]["WorkspaceInvitationInput"] & {
  workspaceId: string;
};

export type MockSerializedAttachment = { bytes: number[]; mimeType: string };
export type MockBinaryAttachment = { bytes: Uint8Array; mimeType: string };
