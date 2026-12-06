import { describe, expect, it } from "vitest";
import { isValidUsername, normalizeUsername } from "./username";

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
