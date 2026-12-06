import { useEffect, useState } from "react";

/** Visual themes of the site; the colors of each live in src/styles.css. */
export const THEMES = [
  { id: "rosa", label: "Violeta", hint: "Claro com destaque violeta (o padrão)" },
  { id: "menta", label: "Floresta", hint: "Claro com destaque verde" },
  { id: "lavanda", label: "Rubi", hint: "Claro com destaque vermelho-rosado" },
  { id: "noite", label: "Noite", hint: "Escuro, para descansar os olhos" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

const KEY = "smiaup-tema";
const isTheme = (v: string | null): v is ThemeId => THEMES.some((t) => t.id === v);

export function storedTheme(): ThemeId {
  try {
    const v = window.localStorage.getItem(KEY);
    return isTheme(v) ? v : "rosa";
  } catch {
    return "rosa";
  }
}

export function applyTheme(id: ThemeId) {
  document.documentElement.dataset["theme"] = id;
}

/** The theme chosen on this device, and a way to change it. */
export function useTheme() {
  const [theme, setTheme] = useState<ThemeId>("rosa");
  useEffect(() => setTheme(storedTheme()), []);
  return {
    theme,
    setTheme: (id: ThemeId) => {
      setTheme(id);
      applyTheme(id);
      try {
        window.localStorage.setItem(KEY, id);
      } catch {
        // private mode: the theme still applies until the page closes
      }
    },
  };
}
