import { z } from "zod";
import {
  FILE_LIMIT_MB, FILE_SIZE_LIMIT, FILENAME_LIMIT, fileMetadataSchema,
  fileExtension, imageAndPdfTypes, matchesImageOrPdf,
} from "../common/fileSchema";

export const receiptLimit = FILE_SIZE_LIMIT;
const mimeTypes = z.enum(imageAndPdfTypes);
export const receiptAccept = [
  ...new Set(mimeTypes.options),
  ...Object.keys(imageAndPdfTypes).map((ext) => "." + ext),
].join(",");
export const receiptHint = `JPEG, PNG, WebP or PDF, up to ${FILE_LIMIT_MB} MB.`;

export const receiptSchema = fileMetadataSchema.extend({ mimeType: mimeTypes }).strict();

export function validateReceiptFile(file: File) {
  const result = receiptSchema.safeParse({
    size: file.size, mimeType: file.type, name: file.name,
  });
  if (!result.success) {
    const issue = result.error.issues[0];
    if (issue.path[0] === "mimeType") throw new Error("Choose a JPEG, PNG, WebP image or PDF.");
    if (issue.path[0] === "name")
      throw new Error(`Use a receipt filename of ${FILENAME_LIMIT} characters or fewer.`);
    throw new Error(issue.message);
  }
  const extension = fileExtension(file);
  if (imageAndPdfTypes[extension as keyof typeof imageAndPdfTypes] !== file.type)
    throw new Error("The file extension must match its type.");
}

export function validateReceiptHeader(file: File, bytes: Uint8Array) {
  if (!matchesImageOrPdf(file.type, bytes))
    throw new Error("The receipt content does not match its file type.");
}
