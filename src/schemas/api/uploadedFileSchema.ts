import { z } from "zod";
import type { UploadKind } from "../../types/api/mocks";

export function uploadedFileSchema(kind: UploadKind) {
  const receipt = kind === "receipt";
  const fileEntry = z.custom<File>(
    value => value != null && typeof value === "object" && "name" in value &&
      "slice" in value && (!receipt || ("arrayBuffer" in value && typeof value.arrayBuffer === "function")),
    receipt ? "Choose one receipt file." : "Choose a file.",
  );
  return z.array(z.unknown()).transform((entries, context) => {
    const parsed = fileEntry.safeParse(entries[0]);
    if (!parsed.success) {
      context.addIssue({ code: "custom", message: parsed.error.issues[0].message });
      return z.NEVER;
    }
    if (receipt && entries.length !== 1) {
      context.addIssue({ code: "custom", message: "Upload one receipt file at a time." });
      return z.NEVER;
    }
    return parsed.data;
  });
}
