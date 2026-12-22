import { z } from "zod";

export const FILE_LIMIT_MB = 10;
export const FILE_SIZE_LIMIT = FILE_LIMIT_MB * 1024 * 1024;
export const FILENAME_LIMIT = 255;
export const FILE_HEADER_BYTES = 12;
const sizeError = `Choose a nonempty file up to ${FILE_LIMIT_MB} MB.`;
const nameError = `Use a filename of ${FILENAME_LIMIT} characters or fewer.`;

export const fileMetadataSchema = z.object({
  size: z.int().min(1, sizeError).max(FILE_SIZE_LIMIT, sizeError),
  name: z.string().min(1, nameError).max(FILENAME_LIMIT, nameError),
});

export const imageAndPdfTypes = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
} as const;

export function fileExtension(file: File) {
  return file.name.split(".").at(-1)?.toLowerCase() ?? "";
}

export function matchesImageOrPdf(type: string, bytes: Uint8Array) {
  const header = String.fromCharCode(...bytes);
  switch (type) {
    case "application/pdf": return header.startsWith("%PDF-");
    case "image/jpeg": return header.startsWith("\xff\xd8\xff");
    case "image/png": return header.startsWith("\x89PNG\r\n\x1a\n");
    case "image/webp": return header.startsWith("RIFF") && header.slice(8, FILE_HEADER_BYTES) === "WEBP";
    default: return false;
  }
}
