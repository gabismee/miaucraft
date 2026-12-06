/** Emojis a member can react with (the database accepts only these). */
export const REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🎉"] as const;

type Named = { id: string; display_name: string };

/** The "@nam" being typed right before the caret, or null when the member is not marking anyone. */
export function activeMention(text: string, caret: number): { start: number; query: string } | null {
  const m = text.slice(0, caret).match(/(?:^|\s)@([^\s@]{0,30})$/);
  if (!m) return null;
  const query = m[1] ?? "";
  return { start: caret - query.length - 1, query: query.toLowerCase() };
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Splits a message into normal text and "@Name" marks of the given names. */
export function splitMentions(text: string, names: string[]): { text: string; mention: boolean }[] {
  const list = [...new Set(names.filter(Boolean))].sort((a, b) => b.length - a.length);
  if (list.length === 0) return [{ text, mention: false }];
  const re = new RegExp(`@(?:${list.map(escapeRegExp).join("|")})(?![\\p{L}\\p{N}_])`, "gu");
  const out: { text: string; mention: boolean }[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ text: text.slice(last, at), mention: false });
    out.push({ text: m[0], mention: true });
    last = at + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), mention: false });
  return out;
}

/** Members marked with "@Name" in a message. */
export function mentionedIds(text: string, members: Named[]): string[] {
  const marked = new Set(
    splitMentions(text, members.map((m) => m.display_name))
      .filter((p) => p.mention)
      .map((p) => p.text.slice(1)),
  );
  return members.filter((m) => marked.has(m.display_name)).map((m) => m.id);
}

/** "Ana está digitando…" for the people writing right now. */
export function typingText(names: string[]): string {
  if (names.length === 0) return "";
  if (names.length === 1) return `${names[0]} está digitando…`;
  if (names.length === 2) return `${names[0]} e ${names[1]} estão digitando…`;
  return "Várias pessoas estão digitando…";
}

/** How long "Mensagem excluída" stays in the chat before the message leaves it. */
export const DELETED_VISIBLE_MS = 5000;

/** Deleted messages stay only while they were just deleted in front of the member. */
export function isShownInChat(m: { id: string; deleted: boolean }, justDeleted: readonly string[]): boolean {
  return !m.deleted || justDeleted.includes(m.id);
}
