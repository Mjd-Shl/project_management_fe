import { z } from "zod";

export const COMMENT_MAX_LENGTH = 10_000;
export const MENTION_QUERY_MAX_LENGTH = 64;

export function mentionQueryText(textBeforeCaret: string) {
  const match = textBeforeCaret.match(/(?:^|\s)@([^@\n]*)$/);
  return match && match[1].length <= MENTION_QUERY_MAX_LENGTH ? match[1] : null;
}

export const commentSchema = z.object({
  body: z.string().trim()
    .min(1, "Write a comment.")
    .max(COMMENT_MAX_LENGTH, `Use ${COMMENT_MAX_LENGTH.toLocaleString("en-US")} characters or fewer.`),
});
