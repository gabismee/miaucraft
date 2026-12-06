import type { CSSProperties } from "react";

/** Colours a member picked for the own profile are stored as #rrggbb. */
export const isHexColor = (value: string | null | undefined): value is string =>
  !!value && /^#[0-9a-f]{6}$/i.test(value);

/** Text colour (light or dark) that stays readable on top of the given colour. */
export function readableOn(hex: string): "#ffffff" | "#241a2b" {
  const channel = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  return luminance > 0.45 ? "#241a2b" : "#ffffff";
}

/** Token overrides that paint a profile with its owner's highlight colour. */
export function accentStyle(accent: string | null | undefined): CSSProperties | undefined {
  if (!isHexColor(accent)) return undefined;
  return {
    "--primary": accent,
    "--primary-foreground": readableOn(accent),
    "--primary-deep": `color-mix(in oklab, ${accent} 78%, black)`,
    "--ring": accent,
  } as CSSProperties;
}
