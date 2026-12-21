import { describe, expect, it } from "vitest";
import { AVATAR_FRAMES, avatarFrame } from "./avatar-frames";

describe("avatar frames", () => {
  it("offers only the Christmas wreath", () => {
    expect(AVATAR_FRAMES.map((frame) => frame.id)).toEqual(["guirlanda-natal-1"]);
  });

  it("resolves each available frame image", () => {
    expect(avatarFrame("guirlanda-natal-1")?.image).toContain("guirlanda-primeiro-natal.png");
  });

  it("attributes the wreath to Creft's profile", () => {
    expect(avatarFrame("guirlanda-natal-1")?.creator).toEqual({ name: "Creft", profileId: "be70ad73-e927-4131-986f-dbee083d9b61" });
  });

  it("does not resolve the retired wreaths", () => {
    expect(avatarFrame("ano-novo")).toBeNull();
    expect(avatarFrame("celebracao-2027")).toBeNull();
    expect(avatarFrame("vermelha")).toBeNull();
    expect(avatarFrame("verde")).toBeNull();
  });

  it("uses no frame for an empty or unknown value", () => {
    expect(avatarFrame(null)).toBeNull();
    expect(avatarFrame("dourada")).toBeNull();
  });
});
