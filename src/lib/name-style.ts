import type { CSSProperties } from "react";
import { isHexColor } from "@/lib/profile-colors";

/** Fonts a member can pick for the own name. `id: null` is the site's own font. */
export const NAME_FONTS = [
  { id: null, label: "Padrão", family: null },
  { id: "elegante", label: "Elegante", family: '"Playfair Display", Georgia, serif' },
  { id: "manuscrita", label: "Manuscrita", family: '"Caveat", cursive' },
  { id: "codigo", label: "Código", family: '"JetBrains Mono", ui-monospace, monospace' },
  { id: "pixel", label: "Pixel", family: '"Pixelify Sans", ui-sans-serif, sans-serif' },
] as const;

export type NameLook = {
  name_color?: string | null;
  name_color_2?: string | null;
  name_font?: string | null;
};

/** How a member's name is painted everywhere: font, plus a solid colour or a two-colour gradient. */
export function nameStyle(look: NameLook | null | undefined): CSSProperties | undefined {
  if (!look) return undefined;
  const style: CSSProperties = {};
  const family = NAME_FONTS.find((f) => f.id !== null && f.id === look.name_font)?.family;
  if (family) style.fontFamily = family;
  if (isHexColor(look.name_color)) {
    if (isHexColor(look.name_color_2)) {
      style.backgroundImage = `linear-gradient(90deg, ${look.name_color}, ${look.name_color_2})`;
      style.backgroundClip = "text";
      style.WebkitBackgroundClip = "text";
      style.color = "transparent";
      style.WebkitTextFillColor = "transparent";
      // Room for slanted letters, which would otherwise be cut where the painted area ends.
      style.paddingInline = "0.12em";
    } else {
      style.color = look.name_color;
    }
  }
  return Object.keys(style).length ? style : undefined;
}
