import type { ValidatedAttachment } from "../../types/taskDiscussion";
import { validateAttachmentFile, validateAttachmentHeader } from "../../schemas/task-discussion/attachmentSchema";
import { readFileHeader } from "../common/fileReader";

export async function validateAttachment(file: File): Promise<ValidatedAttachment> {
  const mimeType = validateAttachmentFile(file);
  validateAttachmentHeader(mimeType, await readFileHeader(file));
  return { file, mimeType };
}
