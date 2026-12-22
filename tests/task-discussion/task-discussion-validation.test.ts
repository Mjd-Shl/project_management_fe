import { describe, expect, it } from "vitest";
import { FILE_SIZE_LIMIT } from "../../src/schemas/common/fileSchema";
import { commentSchema } from "../../src/schemas/task-discussion/commentSchema";
import { validateAttachment } from "../../src/services/task-discussion/taskAttachments";
import {
  changeMentionDraft,
  insertMention,
  mentionQuery,
  parseMentions,
  serializeMentions,
} from "../../src/services/task-discussion/taskMentions";
describe("TL-130 mentions", () => {
  it("accepts a 64-character mention query and rejects a longer one", () => {
    const query = "a".repeat(64);
    const text = "Hi @" + query;
    expect(mentionQuery(text, text.length)).toEqual({ start: 3, end: text.length, query });
    expect(mentionQuery(text + "b", text.length + 1)).toBeNull();
  });
  it("inserts a readable name and serializes the selected identity", () => {
    const next = insertMention(
      { text: "Hello @ma", mentions: [] },
      { start: 6, end: 9 },
      { id: "maya", name: "Maya Khoury" },
    );
    expect(next.draft.text).toBe("Hello @Maya Khoury ");
    expect(serializeMentions(next.draft)).toBe("Hello @[Maya Khoury](maya) ");
  });
  it("preserves multiple mentions through edits before and after them", () => {
    const draft = parseMentions(
      "Hi @[Ali Hammoud](ali) and @[Maya Khoury](maya).",
    );
    const changed = changeMentionDraft(draft, "Please " + draft.text);
    expect(serializeMentions(changed)).toBe(
      "Please Hi @[Ali Hammoud](ali) and @[Maya Khoury](maya).",
    );
  });
  it("removes identity metadata when a mentioned name changes", () => {
    const draft = parseMentions("@[Ali Hammoud](ali)");
    expect(serializeMentions(changeMentionDraft(draft, "@Ali Hammou"))).toBe(
      "@Ali Hammou",
    );
  });
  it("does not treat an email as a mention and uses the cursor position", () => {
    expect(mentionQuery("ali@example.com", 15)).toBeNull();
    expect(mentionQuery("Hi @ma and more", 6)).toMatchObject({
      query: "ma",
      start: 3,
    });
  });
  it("validates empty and oversized comments", () => {
    expect(commentSchema.safeParse({ body: "  " }).success).toBe(false);
    expect(commentSchema.safeParse({ body: "x".repeat(10001) }).success).toBe(
      false,
    );
  });
});
describe("TL-130 attachment validation", () => {
  it.each([
    ["image.png", "image/png", "\x89PNG\r\n\x1a\n"],
    ["brief.pdf", "application/pdf", "%PDF-1.7"],
    [
      "work.docx",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "PK\x03\x04",
    ],
    ["archive.zip", "application/zip", "PK\x05\x06"],
    ["photo.gif", "image/gif", "GIF89a"],
  ])("accepts %s with matching content", async (name, type, header) => {
    const bytes = Uint8Array.from(header, (c) => c.charCodeAt(0));
    await expect(
      validateAttachment(new File([bytes], name, { type })),
    ).resolves.toMatchObject({ mimeType: type });
  });
  it("accepts Office files when the browser omits the MIME type", async () => {
    await expect(
      validateAttachment(new File(["PK\x03\x04"], "sheet.xlsx")),
    ).resolves.toMatchObject({
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
  });
  it.each([
    ["bad.exe", "application/octet-stream", "MZ"],
    ["unsupported.avif", "image/avif", "....ftypavif"],
    ["legacy.doc", "application/msword", "legacy"],
    ["legacy.xls", "application/vnd.ms-excel", "legacy"],
    ["legacy.ppt", "application/vnd.ms-powerpoint", "legacy"],
    ["bad.svg", "image/svg+xml", "<svg/>"],
    ["bad.pdf", "application/pdf", "<html>"],
    ["bad.png", "application/pdf", "%PDF-1.7"],
  ])("rejects %s before upload", async (name, type, body) => {
    await expect(
      validateAttachment(new File([body], name, { type })),
    ).rejects.toThrow();
  });
  it("rejects empty and over-limit files", async () => {
    await expect(
      validateAttachment(
        new File([], "brief.pdf", { type: "application/pdf" }),
      ),
    ).rejects.toThrow("nonempty");
    await expect(
      validateAttachment(
        new File([new Uint8Array(FILE_SIZE_LIMIT + 1)], "brief.pdf", {
          type: "application/pdf",
        }),
      ),
    ).rejects.toThrow("10 MB");
  });
});
