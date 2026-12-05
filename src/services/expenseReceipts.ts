import { z } from "zod";
export const receiptLimit = 10 * 1024 * 1024;
export const receiptTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;
export const receiptSchema = z
  .object({
    name: z.string().min(1).max(255),
    mimeType: z.enum(receiptTypes),
    size: z.number().int().min(1).max(receiptLimit),
  })
  .strict();
export type Receipt = z.infer<typeof receiptSchema>;
const extensions: Record<string, string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "application/pdf": ["pdf"],
};
async function bytesOf(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === "function") return blob.arrayBuffer();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(new Error("Could not read the receipt."));
    reader.onabort = () => reject(new Error("Receipt reading was cancelled."));
    reader.readAsArrayBuffer(blob);
  });
}
export async function readReceipt(file: File): Promise<File> {
  if (!file.size || file.size > receiptLimit)
    throw new Error("Choose a nonempty file up to 10 MB.");
  if (!receiptTypes.includes(file.type as (typeof receiptTypes)[number]))
    throw new Error("Choose a JPEG, PNG, WebP image or PDF.");
  if (
    !extensions[file.type].includes(
      file.name.split(".").at(-1)?.toLowerCase() ?? "",
    )
  )
    throw new Error("The file extension must match its type.");
  if (file.name.length > 255)
    throw new Error("Use a receipt filename of 255 characters or fewer.");
  const bytes = new Uint8Array(await bytesOf(file.slice(0, 12)));
  const header = Array.from(bytes, (byte) => String.fromCharCode(byte)).join(
    "",
  );
  const valid =
    file.type === "application/pdf"
      ? header.startsWith("%PDF-")
      : file.type === "image/jpeg"
        ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
        : file.type === "image/png"
          ? header.slice(0, 8) === "\x89PNG\r\n\x1a\n"
          : header.startsWith("RIFF") && header.slice(8, 12) === "WEBP";
  if (!valid)
    throw new Error("The receipt content does not match its file type.");
  return file;
}
