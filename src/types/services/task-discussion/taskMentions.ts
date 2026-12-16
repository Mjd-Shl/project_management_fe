

export type Mention = { start: number; end: number; name: string; id: string };

export type MentionDraft = { text: string; mentions: Mention[] };

export type MentionRange = { start: number; end: number };

export type MentionCandidate = { id: string; name: string };
