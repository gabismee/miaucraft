import { describe, expect, it } from "vitest";
import { canPinContent } from "./profile-pin";

describe("destaque do perfil", () => {
  it("permite fixar publicação e wiki próprias", () => {
    expect(canPinContent("maria", { author_id: "maria", repost_of: null })).toBe(true);
    expect(canPinContent("maria", { author_id: "maria" })).toBe(true);
  });
  it("não permite fixar conteúdo de outra pessoa", () => {
    expect(canPinContent("maria", { author_id: "joao" })).toBe(false);
  });
  it("não permite fixar republicações", () => {
    expect(canPinContent("maria", { author_id: "maria", repost_of: "original" })).toBe(false);
  });
});