export type Vote = -1 | 0 | 1;
export type SortMode = "hot" | "new" | "top";

/** One vote per person: clicking the same arrow again removes it, the other arrow switches it. */
export const nextVote = (current: Vote, clicked: 1 | -1): Vote => (current === clicked ? 0 : clicked);

export const scoreOf = (votes: readonly { value: number }[]) => votes.reduce((sum, v) => sum + v.value, 0);

export const myVote = (votes: readonly { user_id: string; value: number }[], userId: string | undefined): Vote =>
  ((votes.find((v) => v.user_id === userId)?.value ?? 0) as Vote);

/** "Em alta": votes count, but a topic slowly sinks as it gets older. */
export function hotRank(score: number, createdAt: string, now = Date.now()): number {
  const hours = Math.max(0, now - new Date(createdAt).getTime()) / 3_600_000;
  return (score + 1) / (hours + 2) ** 1.5;
}

type Sortable = { score: number; created_at: string };

export function sortBy<T extends Sortable>(items: readonly T[], mode: SortMode, now = Date.now()): T[] {
  const newest = (a: T, b: T) => b.created_at.localeCompare(a.created_at);
  const list = [...items];
  if (mode === "new") return list.sort(newest);
  if (mode === "top") return list.sort((a, b) => b.score - a.score || newest(a, b));
  return list.sort((a, b) => hotRank(b.score, b.created_at, now) - hotRank(a.score, a.created_at, now));
}
