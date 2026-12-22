import type { components } from "./api/schema";
import type { BoardState } from "./board";
import type { WorkspaceMember } from "./api/apiTypes";
import type { commentSchema } from "../schemas/task-discussion/commentSchema";
import type { z } from "zod";

export type TaskComment = components["schemas"]["Comment"];

export type TaskAttachment = components["schemas"]["TaskAttachment"];

export type TaskActivity = components["schemas"]["TaskActivity"];

export type UploadProgress = {
  name: string;
  percent: number | null;
  error?: string;
  file: File;
};

export type UploadProgressPatch = Partial<Pick<UploadProgress, "percent" | "error">>;

export type TaskDiscussionState = {
  comments: TaskComment[];
  attachments: TaskAttachment[];
  activity: TaskActivity[];
  userId: string;
  loading: boolean;
  error: string;
  pending: string[];
  uploading: boolean;
  uploads: UploadProgress[];
};

export type TaskDiscussionProps = {
  taskId: string;
  board: BoardState;
};

export type MentionTextProps = { body: string };

export type CommentComposerProps = {
  initialBody?: string;
  members: WorkspaceMember[];
  label: string;
  pending: boolean;
  submit: (body: string) => Promise<boolean>;
  onDone?: () => void;
  onCancel?: () => void;
};

export type CommentFormValues = z.infer<typeof commentSchema>;

export type AttachmentRowProps = { attachment: TaskAttachment };

export type ValidatedAttachment = { file: File; mimeType: string };

export type MentionRange = { start: number; end: number };

export type MentionQuery = MentionRange & { query: string };

export type Mention = MentionRange & { name: string; id: string };

export type MentionDraft = { text: string; mentions: Mention[] };

export type MentionInsertResult = { draft: MentionDraft; caret: number };

export type MentionCandidate = Pick<WorkspaceMember, "id" | "name">;
