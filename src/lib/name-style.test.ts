import { describe, expect, it } from "vitest";
import { NAME_FONTS, nameStyle } from "./name-style";

describe("name style", () => {
  it("offers 5 font options", () => {
    expect(NAME_FONTS).toHaveLength(5);
  });
  it("paints a solid colour", () => {
    expect(nameStyle({ name_color: "#ff0000" })).toEqual({ color: "#ff0000" });
  });
  it("paints a gradient when two colours are set", () => {
    const style = nameStyle({ name_color: "#ff0000", name_color_2: "#0000ff" });
    expect(style?.backgroundImage).toBe("linear-gradient(90deg, #ff0000, #0000ff)");
    expect(style?.color).toBe("transparent");
  });
  it("applies the chosen font and ignores unknown ones", () => {
    expect(nameStyle({ name_font: "pixel" })?.fontFamily).toContain("Pixelify Sans");
    expect(nameStyle({ name_font: "comic" })).toBeUndefined();
  });
});
