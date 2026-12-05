// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import {
  readReceipt,
  receiptLimit,
  receiptSchema,
} from "../src/services/expenseReceipts";
const png = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWQ0AAAAASUVORK5CYII=",
  ),
  (char) => char.charCodeAt(0),
);
describe("receipt validation before upload", () => {
  it("reads a PNG thumbnail without making an HTTP request", async () => {
    const fetch = vi.spyOn(globalThis, "fetch");
    try {
      const receipt = await readReceipt(
        new File([png], "receipt.png", { type: "image/png" }),
      );
      expect(receipt.dataUrl).toContain("data:image/png;base64,");
      expect(receipt.size).toBe(png.length);
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      fetch.mockRestore();
    }
  });
  it("accepts a PDF and uppercase extension", async () => {
    expect(
      (
        await readReceipt(
          new File(["%PDF-1.7\nreceipt"], "RECEIPT.PDF", {
            type: "application/pdf",
          }),
        )
      ).mimeType,
    ).toBe("application/pdf");
  });
  it.each([
    { name: "receipt.exe", type: "application/octet-stream", data: "invalid" },
    { name: "receipt.svg", type: "image/svg+xml", data: "<svg/>" },
    { name: "receipt.png", type: "image/png", data: "not an image" },
    { name: "receipt.jpg", type: "image/png", data: "not an image" },
    { name: "receipt.pdf", type: "application/pdf", data: "fake" },
    { name: "empty.pdf", type: "application/pdf", data: "" },
  ])("refuses $name with invalid content/type", async (file) => {
    await expect(
      readReceipt(new File([file.data], file.name, { type: file.type })),
    ).rejects.toThrow();
  });
  it("rejects oversized files before reading bytes", async () => {
    const file = new File(["%PDF-1.7"], "large.pdf", {
      type: "application/pdf",
    });
    Object.defineProperty(file, "size", { value: receiptLimit + 1 });
    const reader = vi.spyOn(FileReader.prototype, "readAsDataURL");
    try {
      await expect(readReceipt(file)).rejects.toThrow("5 MB");
      expect(reader).not.toHaveBeenCalled();
    } finally {
      reader.mockRestore();
    }
  });
  it("rejects a receipt payload with a forged length", () => {
    expect(
      receiptSchema.safeParse({
        name: "receipt.pdf",
        mimeType: "application/pdf",
        size: 100,
        dataUrl: "data:application/pdf;base64,JVBERi0xLjc=",
      }).success,
    ).toBe(false);
  });
});
