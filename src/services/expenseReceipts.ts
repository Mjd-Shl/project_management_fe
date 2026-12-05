import { z } from "zod";
export const receiptLimit = 5 * 1024 * 1024;
export const receiptTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;
const extensions: Record<string, string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "application/pdf": ["pdf"],
};
function matchesHeader(bytes: string, type: string) {
  if (type === "application/pdf") return bytes.startsWith("%PDF-");
  if (type === "image/jpeg")
    return (
      bytes.charCodeAt(0) === 255 &&
      bytes.charCodeAt(1) === 216 &&
      bytes.charCodeAt(2) === 255
    );
  if (type === "image/png") return bytes.slice(0, 8) === "\x89PNG\r\n\x1a\n";
  return (
    type === "image/webp" &&
    bytes.startsWith("RIFF") &&
    bytes.slice(8, 12) === "WEBP"
  );
}
export const receiptSchema = z
  .object({
    name: z.string().min(1).max(255),
    mimeType: z.enum(receiptTypes),
    size: z.number().int().min(1).max(receiptLimit),
    dataUrl: z.string().max(7_000_000),
  })
  .superRefine((receipt, context) => {
    try {
      if (
        !extensions[receipt.mimeType]?.includes(
          receipt.name.split(".").at(-1)?.toLowerCase() ?? "",
        )
      )
        throw new Error();
      const prefix = `data:${receipt.mimeType};base64,`;
      if (!receipt.dataUrl.startsWith(prefix)) throw new Error();
      const bytes = atob(receipt.dataUrl.slice(prefix.length));
      if (
        bytes.length !== receipt.size ||
        !matchesHeader(bytes, receipt.mimeType)
      )
        throw new Error();
    } catch {
      context.addIssue({
        code: "custom",
        message: "The receipt content does not match its file type.",
      });
    }
  });
export type Receipt = z.infer<typeof receiptSchema>;
export async function readReceipt(file: File): Promise<Receipt> {
  if (!file.size || file.size > receiptLimit)
    throw new Error("Choose a nonempty file up to 5 MB.");
  if (!receiptTypes.includes(file.type as (typeof receiptTypes)[number]))
    throw new Error("Choose a JPEG, PNG, WebP image or PDF.");
  if (
    !extensions[file.type].includes(
      file.name.split(".").at(-1)?.toLowerCase() ?? "",
    )
  )
    throw new Error("The file extension must match its type.");
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read the receipt."));
    reader.onabort = () => reject(new Error("Receipt reading was cancelled."));
    reader.readAsDataURL(file);
  });
  const result = receiptSchema.safeParse({
    name: file.name,
    mimeType: file.type,
    size: file.size,
    dataUrl,
  });
  if (!result.success)
    throw new Error("The receipt content does not match its file type.");
  return result.data;
}
