import { describe, expect, it } from "vitest";
import { AVATAR_FRAMES, avatarFrame } from "./avatar-frames";

describe("avatar frames", () => {
  it("offers the red and green frames to choose from", () => {
    expect(AVATAR_FRAMES.map((frame) => frame.id)).toEqual(["vermelha", "verde"]);
  });

  it("resolves each available frame image", () => {
    expect(avatarFrame("vermelha")?.image).toContain("moldura-vermelha.png");
    expect(avatarFrame("verde")?.image).toContain("moldura-verde.png");
  });

  it("uses no frame for an empty or unknown value", () => {
    expect(avatarFrame(null)).toBeNull();
    expect(avatarFrame("dourada")).toBeNull();
  });
});
