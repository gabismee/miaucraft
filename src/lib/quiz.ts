export const QUIZ_LIMITS = { title: 80, description: 300, question: 200, option: 80, minOptions: 2, maxOptions: 4, maxQuestions: 30 } as const;

export function canEditQuiz(authorId: string, userId: string | undefined): boolean {
  return userId !== undefined && authorId === userId;
}

export type Play = { user_id: string; quiz_id: string; score: number; created_at: string };
export type Ranked = { userId: string; points: number; at: string };

/** Save rows are owner-only; never infer a save from another member's activity. */
export function isQuizSaved(quiz: { content_saves: readonly { user_id: string }[] }, userId: string | undefined): boolean {
  return userId !== undefined && quiz.content_saves.some((save) => save.user_id === userId);
}

/** Each member's best round of one quiz: most points first; on a tie, who got there first. */
export function rankQuiz(plays: readonly Play[]): Ranked[] {
  const best = new Map<string, Ranked>();
  for (const p of plays) {
    const current = best.get(p.user_id);
    if (!current || p.score > current.points || (p.score === current.points && p.created_at < current.at)) {
      best.set(p.user_id, { userId: p.user_id, points: p.score, at: p.created_at });
    }
  }
  return [...best.values()].sort((a, b) => b.points - a.points || a.at.localeCompare(b.at));
}

/** Overall ranking: each member's best score in every quiz, added up. */
export function rankMembers(plays: readonly Play[]): Ranked[] {
  const byQuiz = new Map<string, Play[]>();
  for (const p of plays) byQuiz.set(p.quiz_id, [...(byQuiz.get(p.quiz_id) ?? []), p]);
  const total = new Map<string, Ranked>();
  for (const list of byQuiz.values()) {
    for (const r of rankQuiz(list)) {
      const t = total.get(r.userId);
      total.set(r.userId, { userId: r.userId, points: (t?.points ?? 0) + r.points, at: t && t.at > r.at ? t.at : r.at });
    }
  }
  return [...total.values()].filter((r) => r.points > 0).sort((a, b) => b.points - a.points || a.at.localeCompare(b.at));
}

export type DraftQuestion = { text: string; options: string[]; correct: number; image_url?: string | null };

const emptyDraftQuestion = (): DraftQuestion => ({ text: "", options: ["", ""], correct: 0, image_url: null });

/** Cleans the questions typed in the form; throws a message the member can read when something is missing. */
export function cleanQuestions(questions: readonly DraftQuestion[]): DraftQuestion[] {
  if (questions.length === 0) throw new Error("O quiz precisa de pelo menos 1 pergunta.");
  return questions.map((q, i) => {
    const text = q.text.trim();
    if (!text) throw new Error(`Escreva a pergunta ${i + 1}.`);
    const kept = q.options.map((o, index) => ({ label: o.trim(), index })).filter((o) => o.label);
    if (kept.length < QUIZ_LIMITS.minOptions) throw new Error(`A pergunta ${i + 1} precisa de pelo menos 2 respostas.`);
    const correct = kept.findIndex((o) => o.index === q.correct);
    if (correct < 0) throw new Error(`Marque qual é a resposta certa da pergunta ${i + 1}.`);
    return { text, options: kept.map((o) => o.label), correct, image_url: q.image_url ?? null };
  });
}

export { emptyDraftQuestion };
