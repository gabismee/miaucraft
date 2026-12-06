import { type CSSProperties, useEffect, useState } from "react";
import { isHexColor, readableOn } from "./profile-colors";

/** Light or dark; the colors of each live in src/styles.css. */
export const MODES = [
  { id: "escuro", label: "Escuro", hint: "O padrão do MiauCraft" },
  { id: "claro", label: "Claro", hint: "Fundo claro" },
] as const;

export type ModeId = (typeof MODES)[number]["id"];

/** Highlight colours offered as shortcuts; any other colour can be picked too. */
export const ACCENT_PRESETS = ["#8b5cf6", "#ec4899", "#ef4444", "#f59e0b", "#22c55e", "#06b6d4", "#3b82f6"] as const;

const MODE_KEY = "miaucraft-tema";
const ACCENT_KEY = "miaucraft-destaque";
/** Where the theme was kept before the site had light/dark + highlight colour. */
const LEGACY_KEY = "smiaup-tema";

/** The mode to use: the saved choice, else what an older saved theme meant, else dark. */
export function modeFromStored(saved: string | null, legacy: string | null): ModeId {
  if (saved === "escuro" || saved === "claro") return saved;
  if (legacy === "rosa" || legacy === "menta" || legacy === "lavanda") return "claro";
  return "escuro";
}

const read = (key: string) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string | null) => {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // private mode: the choice still applies until the page closes
  }
};

export const storedMode = () => modeFromStored(read(MODE_KEY), read(LEGACY_KEY));
export function storedAccent(): string | null {
  const value = read(ACCENT_KEY);
  return isHexColor(value) ? value : null;
}

const ACCENT_VARS = ["--primary", "--primary-foreground", "--primary-deep", "--ring", "--sidebar-primary", "--accent", "--accent-foreground"] as const;

/** Token overrides that repaint the site with the member's highlight colour. */
export function accentTokens(accent: string | null | undefined): CSSProperties | undefined {
  if (!isHexColor(accent)) return undefined;
  return {
    "--primary": accent,
    "--primary-foreground": readableOn(accent),
    "--primary-deep": `color-mix(in oklab, ${accent} 78%, black)`,
    "--ring": accent,
    "--sidebar-primary": accent,
    "--accent": `color-mix(in oklab, ${accent} 20%, var(--card))`,
    "--accent-foreground": `color-mix(in oklab, ${accent} 45%, var(--foreground))`,
  } as CSSProperties;
}

export function applyTheme(mode: ModeId, accent: string | null) {
  const root = document.documentElement;
  root.dataset["theme"] = mode;
  const tokens = accentTokens(accent) as Record<string, string> | undefined;
  for (const name of ACCENT_VARS) {
    const value = tokens?.[name];
    if (value) root.style.setProperty(name, value);
    else root.style.removeProperty(name);
  }
}

/** The look chosen on this device (mode + highlight colour), and ways to change it. */
export function useTheme() {
  const [mode, setModeState] = useState<ModeId>("escuro");
  const [accent, setAccentState] = useState<string | null>(null);
  useEffect(() => {
    setModeState(storedMode());
    setAccentState(storedAccent());
  }, []);
  return {
    mode,
    accent,
    setMode: (next: ModeId) => {
      setModeState(next);
      applyTheme(next, accent);
      write(MODE_KEY, next);
    },
    setAccent: (next: string | null) => {
      const value = isHexColor(next) ? next : null;
      setAccentState(value);
      applyTheme(mode, value);
      write(ACCENT_KEY, value);
    },
  };
}
