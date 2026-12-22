import { validateReceiptFile, validateReceiptHeader } from "../../schemas/expenses/receiptSchema";

import { readFileHeader } from "../common/fileReader";

export async function readReceipt(file: File): Promise<File> {
  validateReceiptFile(file);
  const bytes = await readFileHeader(file);
  validateReceiptHeader(file, bytes);
  return file;
}
