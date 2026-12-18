import { describe, expect, it } from "vitest";
import { AVATAR_FRAMES, avatarFrame } from "./avatar-frames";

describe("avatar frames", () => {
  it("offers the Christmas and New Year frames", () => {
    expect(AVATAR_FRAMES.map((frame) => frame.id)).toEqual(["guirlanda-natal-1", "ano-novo"]);
  });

  it("resolves each available frame image", () => {
    expect(avatarFrame("guirlanda-natal-1")?.image).toContain("guirlanda-primeiro-natal.png");
    expect(avatarFrame("ano-novo")?.image).toContain("moldura-ano-novo.png");
  });

  it("attributes the wreath to Creft's profile", () => {
    expect(avatarFrame("guirlanda-natal-1")?.creator).toEqual({ name: "Creft", profileId: "be70ad73-e927-4131-986f-dbee083d9b61" });
    expect(avatarFrame("ano-novo")?.creator).toEqual({ name: "Creft", profileId: "be70ad73-e927-4131-986f-dbee083d9b61" });
  });

  it("does not resolve the retired wreaths", () => {
    expect(avatarFrame("vermelha")).toBeNull();
    expect(avatarFrame("verde")).toBeNull();
  });

  it("uses no frame for an empty or unknown value", () => {
    expect(avatarFrame(null)).toBeNull();
    expect(avatarFrame("dourada")).toBeNull();
  });
});
