import type { components } from "../schema";

export type S = components["schemas"];

export type MockSerializedAttachment = { bytes: number[]; mimeType: string };

export type MockWorkspaceInvitation = {
  workspaceId: string;
  email: string;
  role: S["WorkspaceRole"];
};

export type MockBinaryAttachment = { bytes: Uint8Array; mimeType: string };
