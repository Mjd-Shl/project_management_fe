import { z } from "zod";
export const commentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Write a comment.")
    .max(10000, "Use 10,000 characters or fewer."),
});
export type Mention = { start: number; end: number; name: string; id: string };
export type MentionDraft = { text: string; mentions: Mention[] };
export function parseMentions(body: string): MentionDraft {
  const mentions: Mention[] = [];
  let text = "",
    cursor = 0;
  for (const match of body.matchAll(/@\[([^\]\n]+)\]\(([^()\s]+)\)/g)) {
    text += body.slice(cursor, match.index);
    const start = text.length;
    text += "@" + match[1];
    mentions.push({ start, end: text.length, name: match[1], id: match[2] });
    cursor = match.index! + match[0].length;
  }
  return { text: text + body.slice(cursor), mentions };
}
export function changeMentionDraft(
  draft: MentionDraft,
  text: string,
): MentionDraft {
  let start = 0;
  while (
    start < draft.text.length &&
    start < text.length &&
    draft.text[start] === text[start]
  )
    start++;
  let oldEnd = draft.text.length,
    newEnd = text.length;
  while (
    oldEnd > start &&
    newEnd > start &&
    draft.text[oldEnd - 1] === text[newEnd - 1]
  ) {
    oldEnd--;
    newEnd--;
  }
  const delta = newEnd - oldEnd;
  return {
    text,
    mentions: draft.mentions.flatMap((mention) =>
      mention.end <= start
        ? [mention]
        : mention.start >= oldEnd
          ? [
              {
                ...mention,
                start: mention.start + delta,
                end: mention.end + delta,
              },
            ]
          : [],
    ),
  };
}
export function mentionQuery(text: string, caret: number) {
  const match = text.slice(0, caret).match(/(?:^|\s)@([^@\n]{0,64})$/);
  return match
    ? { start: caret - match[1].length - 1, end: caret, query: match[1] }
    : null;
}
export function insertMention(
  draft: MentionDraft,
  range: { start: number; end: number },
  member: { id: string; name: string },
) {
  const name = member.name.replace(/[[\]\n]/g, " ");
  const text =
    draft.text.slice(0, range.start) +
    "@" +
    name +
    " " +
    draft.text.slice(range.end);
  const changed = changeMentionDraft(draft, text);
  changed.mentions.push({
    start: range.start,
    end: range.start + name.length + 1,
    id: member.id,
    name,
  });
  return { draft: changed, caret: range.start + name.length + 2 };
}
export function serializeMentions(draft: MentionDraft) {
  let body = draft.text;
  for (const item of [...draft.mentions].sort((a, b) => b.start - a.start)) {
    if (body.slice(item.start, item.end) === "@" + item.name)
      body =
        body.slice(0, item.start) +
        `@[${item.name}](${item.id})` +
        body.slice(item.end);
  }
  return body;
}
