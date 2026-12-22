import { FILE_HEADER_BYTES } from "../../schemas/common/fileSchema";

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

export async function readFileHeader(file: File) {
  return new Uint8Array(await blobBytes(file.slice(0, FILE_HEADER_BYTES)));
}
