import type { components } from "./api/schema";
import type { TaskBoard } from "./tasks";

export type TaskComment = components["schemas"]["Comment"];

export type TaskAttachment = components["schemas"]["TaskAttachment"];

export type TaskActivity = components["schemas"]["TaskActivity"];

export type State = {
  comments: TaskComment[];
  attachments: TaskAttachment[];
  activity: TaskActivity[];
  userId: string;
  loading: boolean;
  error: string;
  pending: string[];
  uploading: boolean;
  uploads: {
    name: string;
    percent: number | null;
    error?: string;
    file: File;
  }[];
};

export type UploadProgressPatch = { percent?: number | null; error?: string };

export type Member = components["schemas"]["Member"];

export type TaskDiscussionProps = {
  taskId: string;
  board: TaskBoard;
};

export type MentionTextProps = { body: string };

export type CommentComposerProps = {
  initialBody?: string;
  members: Member[];
  label: string;
  pending: boolean;
  submit: (body: string) => Promise<boolean>;
  onDone?: () => void;
  onCancel?: () => void;
};

export type CommentFormValues = { body: string };

export type AttachmentRowProps = { attachment: TaskAttachment };

export type ValidatedAttachment = { file: File; mimeType: string };

export type Mention = { start: number; end: number; name: string; id: string };

export type MentionDraft = { text: string; mentions: Mention[] };

export type MentionRange = { start: number; end: number };

export type MentionCandidate = { id: string; name: string };
