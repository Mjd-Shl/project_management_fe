import { fileExtension, fileMetadataSchema, imageAndPdfTypes, matchesImageOrPdf } from "../common/fileSchema";

const types: Record<string, string> = {
  ...imageAndPdfTypes,
  gif: "image/gif",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  zip: "application/zip",
};
export const attachmentAccept = Object.keys(types).map((ext) => "." + ext).join(",");

export function validateAttachmentFile(file: File) {
  const result = fileMetadataSchema.safeParse(file);
  if (!result.success) throw new Error(result.error.issues[0].message);
  const ext = fileExtension(file);
  if (!Object.hasOwn(types, ext))
    throw new Error("Choose an image, PDF, Office document or ZIP file.");
  const mimeType = types[ext];
  if (
    file.type &&
    file.type !== "application/octet-stream" &&
    file.type !== mimeType &&
    !(ext === "zip" && file.type === "application/x-zip-compressed")
  )
    throw new Error("The file extension must match its type.");
  return mimeType;
}

export function validateAttachmentHeader(mimeType: string, bytes: Uint8Array) {
  const header = String.fromCharCode(...bytes);
  const valid = mimeType === types.gif
    ? /^GIF8[79]a/.test(header)
    : [types.zip, types.docx, types.xlsx, types.pptx].includes(mimeType)
      ? ["PK\x03\x04", "PK\x05\x06", "PK\x07\x08"].some((signature) => header.startsWith(signature))
      : matchesImageOrPdf(mimeType, bytes);
  if (!valid) throw new Error("The file content does not match its type.");
}
