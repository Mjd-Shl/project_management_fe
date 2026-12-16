import type { components } from "../../api/schema";
import type { TaskBoard } from "../../hooks/tasks/useTaskEdits";
import type { TaskAttachment } from "../../api/task-discussion/taskDiscussionApi";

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
