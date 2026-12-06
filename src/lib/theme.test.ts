import { describe, expect, it } from "vitest";
import { accentTokens, modeFromStored } from "./theme";

describe("tema do site", () => {
  it("o site já abre no modo escuro", () => {
    expect(modeFromStored(null, null)).toBe("escuro");
  });
  it("a pessoa pode escolher claro ou escuro", () => {
    expect(modeFromStored("claro", null)).toBe("claro");
    expect(modeFromStored("escuro", "rosa")).toBe("escuro");
  });
  it("quem tinha escolhido um tema claro antigo continua no claro", () => {
    expect(modeFromStored(null, "menta")).toBe("claro");
    expect(modeFromStored(null, "noite")).toBe("escuro");
  });
  it("a cor de destaque escolhida vira a cor principal; valor inválido não muda nada", () => {
    expect(accentTokens("#22c55e")).toMatchObject({ "--primary": "#22c55e" });
    expect(accentTokens("verde")).toBeUndefined();
    expect(accentTokens(null)).toBeUndefined();
  });
});
