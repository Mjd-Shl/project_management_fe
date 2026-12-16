import type { TaskActivity, TaskAttachment, TaskComment } from "../../api/task-discussion/taskDiscussionApi";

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
