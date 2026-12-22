import { mentionQueryText } from "../../schemas/task-discussion/commentSchema";
import type {
  Mention,
  MentionCandidate,
  MentionDraft,
  MentionInsertResult,
  MentionQuery,
  MentionRange,
} from "../../types/taskDiscussion";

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

export function mentionQuery(text: string, caret: number): MentionQuery | null {
  const query = mentionQueryText(text.slice(0, caret));
  if (query === null) return null;
  return { start: caret - query.length - 1, end: caret, query };
}

export function insertMention(
  draft: MentionDraft,
  range: MentionRange,
  member: MentionCandidate,
): MentionInsertResult {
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
