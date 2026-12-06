import { describe, expect, it } from "vitest";
import { isValidUsername, normalizeUsername, passwordProblem } from "./username";

describe("nome de entrada", () => {
  it("ignora maiúsculas, acentos e espaços", () => {
    expect(normalizeUsername(" Gabí Mineira ")).toBe("gabimineira");
  });
  it("exige de 3 a 24 caracteres", () => {
    expect(isValidUsername("ab")).toBe(false);
    expect(isValidUsername("gabi_01")).toBe(true);
    expect(isValidUsername("a".repeat(25))).toBe(false);
  });
});

describe("troca de senha", () => {
  const ok = { current: "antiga123", next: "novaSenha9", confirm: "novaSenha9" };
  it("pede a senha atual", () => {
    expect(passwordProblem({ ...ok, current: "" })).toMatch(/senha atual/);
  });
  it("exige pelo menos 8 caracteres na nova senha", () => {
    expect(passwordProblem({ ...ok, next: "abc1234", confirm: "abc1234" })).toMatch(/8 caracteres/);
  });
  it("exige a nova senha repetida igual e diferente da atual", () => {
    expect(passwordProblem({ ...ok, confirm: "outra" })).toMatch(/não são iguais/);
    expect(passwordProblem({ current: "mesma1234", next: "mesma1234", confirm: "mesma1234" })).toMatch(/diferente/);
    expect(passwordProblem(ok)).toBeNull();
  });
});
