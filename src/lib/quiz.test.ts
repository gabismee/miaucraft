import { describe, expect, it } from "vitest";
import { canEditQuiz, cleanQuestions, isQuizSaved, rankMembers, rankQuiz } from "./quiz";

describe("editar quiz", () => {
  it("somente quem criou pode editar", () => {
    expect(canEditQuiz("ana", "ana")).toBe(true);
    expect(canEditQuiz("ana", "bia")).toBe(false);
    expect(canEditQuiz("ana", undefined)).toBe(false);
  });
  it("preserva a imagem e a resposta certa na edição", () => {
    expect(cleanQuestions([{ text: "Pergunta editada", options: ["A", "B"], correct: 1, image_url: "ana/pergunta.webp" }]))
      .toEqual([{ text: "Pergunta editada", options: ["A", "B"], correct: 1, image_url: "ana/pergunta.webp" }]);
  });
});

const play = (user_id: string, score: number, created_at: string, quiz_id = "q1") => ({ user_id, quiz_id, score, created_at });

describe("quizzes salvos substituem favoritos", () => {
  it("o filtro Salvos usa o salvamento do membro, sem depender de favorito", () => {
    const saved = { content_saves: [{ user_id: "ana" }] };
    expect(isQuizSaved(saved, "ana")).toBe(true);
    expect(isQuizSaved(saved, "bia")).toBe(false);
    expect(isQuizSaved(saved, undefined)).toBe(false);
    expect(isQuizSaved({ content_saves: [] }, "ana")).toBe(false);
  });
});

describe("ranking de pontos dos quizzes", () => {
  it("vale a melhor rodada de cada membro, com mais pontos primeiro", () => {
    const ranking = rankQuiz([play("ana", 2, "2026-01-01"), play("bia", 5, "2026-01-02"), play("ana", 4, "2026-01-03")]);
    expect(ranking.map((r) => [r.userId, r.points])).toEqual([["bia", 5], ["ana", 4]]);
  });
  it("no empate, fica na frente quem fez os pontos primeiro", () => {
    const ranking = rankQuiz([play("ana", 3, "2026-01-05"), play("bia", 3, "2026-01-02")]);
    expect(ranking.map((r) => r.userId)).toEqual(["bia", "ana"]);
  });
  it("o ranking geral soma a melhor pontuação de cada quiz", () => {
    const ranking = rankMembers([
      play("ana", 3, "2026-01-01", "q1"),
      play("ana", 1, "2026-01-02", "q1"),
      play("ana", 4, "2026-01-03", "q2"),
      play("bia", 5, "2026-01-04", "q1"),
    ]);
    expect(ranking.map((r) => [r.userId, r.points])).toEqual([["ana", 7], ["bia", 5]]);
  });
});

describe("criar quiz", () => {
  it("cada pergunta precisa de 2 respostas e de uma resposta certa", () => {
    expect(() => cleanQuestions([])).toThrow();
    expect(() => cleanQuestions([{ text: "Qual?", options: ["a", " "], correct: 0 }])).toThrow();
    expect(() => cleanQuestions([{ text: "Qual?", options: ["a", "", "c"], correct: 1 }])).toThrow();
  });
  it("respostas vazias somem e a certa continua sendo a mesma", () => {
    expect(cleanQuestions([{ text: " Qual? ", options: ["a", "", "c"], correct: 2 }])).toEqual([
      { text: "Qual?", options: ["a", "c"], correct: 1, image_url: null },
    ]);
  });
});
