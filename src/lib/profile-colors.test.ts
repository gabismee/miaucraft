import { describe, expect, it } from "vitest";
import { accentStyle, isHexColor, readableOn } from "./profile-colors";

describe("cores do perfil", () => {
  it("aceita qualquer cor escolhida no seletor e recusa texto que não é cor", () => {
    expect(isHexColor("#ff66aa")).toBe(true);
    expect(isHexColor("red")).toBe(false);
    expect(isHexColor(null)).toBe(false);
  });
  it("o texto sobre a cor de destaque continua legível", () => {
    expect(readableOn("#000000")).toBe("#ffffff");
    expect(readableOn("#ffff66")).toBe("#241a2b");
  });
  it("sem cor escolhida o perfil usa as cores do tema", () => {
    expect(accentStyle(null)).toBeUndefined();
  });
});
