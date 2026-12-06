import { useEffect, useState } from "react";

/** Visual themes of the site; the colors of each live in src/styles.css. */
export const THEMES = [
  { id: "rosa", label: "Algodão-doce", hint: "Rosa e menta (o original)" },
  { id: "menta", label: "Menta", hint: "Verdinho fresco" },
  { id: "lavanda", label: "Lavanda", hint: "Lilás e azul" },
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
