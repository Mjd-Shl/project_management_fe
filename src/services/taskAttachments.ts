export const attachmentLimit = 10 * 1024 * 1024;
const types: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
  pdf: "application/pdf",
  doc: "application/msword",
  xls: "application/vnd.ms-excel",
  ppt: "application/vnd.ms-powerpoint",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  zip: "application/zip",
};
export const attachmentAccept = Object.keys(types)
  .map((ext) => "." + ext)
  .join(",");
export async function blobBytes(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === "function") return blob.arrayBuffer();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(new Error("Could not read the file."));
    reader.onabort = () => reject(new Error("File reading cancelled."));
    reader.readAsArrayBuffer(blob);
  });
}
export async function validateAttachment(
  file: File,
): Promise<{ file: File; mimeType: string }> {
  if (!file.size || file.size > attachmentLimit)
    throw new Error("Choose a nonempty file up to 10 MB.");
  if (!file.name || file.name.length > 255)
    throw new Error("Use a filename of 255 characters or fewer.");
  const ext = file.name.split(".").at(-1)?.toLowerCase() ?? "",
    mimeType = types[ext];
  if (!mimeType)
    throw new Error("Choose an image, PDF, Office document or ZIP file.");
  if (
    file.type &&
    file.type !== "application/octet-stream" &&
    file.type !== mimeType &&
    !(ext === "zip" && file.type === "application/x-zip-compressed")
  )
    throw new Error("The file extension must match its type.");
  const b = new Uint8Array(await blobBytes(file.slice(0, 16))),
    header = String.fromCharCode(...b);
  const zip =
    b[0] === 80 &&
    b[1] === 75 &&
    ((b[2] === 3 && b[3] === 4) ||
      (b[2] === 5 && b[3] === 6) ||
      (b[2] === 7 && b[3] === 8));
  const valid =
    ext === "pdf"
      ? header.startsWith("%PDF-")
      : ["docx", "xlsx", "pptx", "zip"].includes(ext)
        ? zip
        : ["doc", "xls", "ppt"].includes(ext)
          ? [208, 207, 17, 224, 161, 177, 26, 225].every(
              (byte, i) => b[i] === byte,
            )
          : mimeType === "image/jpeg"
            ? b[0] === 255 && b[1] === 216 && b[2] === 255
            : ext === "png"
              ? header.startsWith("\x89PNG\r\n\x1a\n")
              : ext === "gif"
                ? /^GIF8[79]a/.test(header)
                : ext === "webp"
                  ? header.startsWith("RIFF") && header.slice(8, 12) === "WEBP"
                  : header.slice(4, 8) === "ftyp" &&
                    ["avif", "avis"].includes(header.slice(8, 12));
  if (!valid) throw new Error("The file content does not match its type.");
  return { file, mimeType };
}
