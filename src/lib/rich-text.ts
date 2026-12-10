/** Post formatting: text is stored with small tags ([b], [i], [c=cor]) and never as HTML. */
export const TEXT_COLORS = [
  { key: "rosa", label: "Rosa", hex: "#d6336c" },
  { key: "vermelho", label: "Vermelho", hex: "#e03131" },
  { key: "laranja", label: "Laranja", hex: "#e8590c" },
  { key: "verde", label: "Verde", hex: "#2f9e44" },
  { key: "azul", label: "Azul", hex: "#1c7ed6" },
  { key: "roxo", label: "Roxo", hex: "#7048e8" },
] as const;

/** Most letters a publication may have (formatting does not count). */
export const POST_MAX_CHARS = 500;

const HEX = /^#[0-9a-f]{6}$/;

export type Run = {
  text: string;
  bold: boolean;
  italic: boolean;
  color: string | null;
  level: "h1" | "h2" | "h3" | "h4" | null;
  img: string | null;
};

/** The color to paint with: a palette name or any "#rrggbb" picked by the member. */
export const colorHex = (key: string | null) =>
  key && HEX.test(key) ? key : (TEXT_COLORS.find((c) => c.key === key)?.hex ?? null);

/** Browser color value ("#D6336C" or "rgb(214, 51, 108)") as "#rrggbb", or null. */
export function toHex(value: string | null | undefined): string | null {
  if (!value) return null;
  let hex = value.trim().toLowerCase();
  const rgb = hex.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (rgb)
    hex =
      "#" +
      rgb
        .slice(1, 4)
        .map((n) => Number(n).toString(16).padStart(2, "0"))
        .join("");
  return HEX.test(hex) ? hex : null;
}

/** How a browser color is stored: its palette name when it has one, else the "#rrggbb" itself. */
export function colorKey(value: string | null | undefined): string | null {
  const hex = toHex(value);
  return TEXT_COLORS.find((c) => c.hex === hex)?.key ?? hex;
}

function mergeRuns(runs: Run[]): Run[] {
  const out: Run[] = [];
  for (const r of runs) {
    if (!r.text && !r.img) continue;
    const prev = out[out.length - 1];
    if (
      prev &&
      !prev.img &&
      !r.img &&
      prev.bold === r.bold &&
      prev.italic === r.italic &&
      prev.color === r.color &&
      prev.level === r.level
    )
      prev.text += r.text;
    else out.push({ ...r });
  }
  return out;
}

const TAG = /\[(\/?)([bic]|h[1-4]|img)(?:=([a-z]+|#[0-9a-f]{6}))?\]/g;

/** Reads every tag ([b], [i], [c=cor], [h1]-[h4] and [img]caminho[/img]) into formatted runs. */
export function parseRichWithImages(markup: string): Run[] {
  const runs: Run[] = [];
  let bold = false;
  let italic = false;
  let color: string | null = null;
  let level: "h1" | "h2" | "h3" | "h4" | null = null;
  let last = 0;
  const push = (text: string, img: string | null = null) => runs.push({ text, bold, italic, color, level, img });
  for (const m of markup.matchAll(TAG)) {
    const at = m.index ?? 0;
    if (at < last) continue; // inside an [img]…[/img] path already consumed
    const close = m[1] === "/";
    const tag = m[2];
    const arg = m[3] ?? null;
    if (tag === "img") {
      if (close || arg !== null) continue;
      const end = markup.indexOf("[/img]", at + m[0].length);
      if (end === -1) continue;
      push(markup.slice(last, at));
      push("", markup.slice(at + m[0].length, end));
      last = end + "[/img]".length;
      continue;
    }
    // Anything that is not one of our tags stays as normal text.
    if (tag === "c" ? !close && !colorHex(arg) : arg !== null) continue;
    push(markup.slice(last, at));
    last = at + m[0].length;
    if (tag === "b") bold = !close;
    else if (tag === "i") italic = !close;
    else if (tag === "c") color = close ? null : arg;
    else level = close ? null : (tag as "h1" | "h2" | "h3" | "h4");
  }
  push(markup.slice(last));
  return mergeRuns(runs);
}

/** Same as above, without the images (used for letter counts and plain text). */
export const parseRich = (markup: string): Run[] => parseRichWithImages(markup).filter((r) => !r.img);

export function toMarkup(runs: Run[]): string {
  return mergeRuns(runs)
    .map((r) => {
      let s = r.text;
      if (r.img) s = `[img]${r.img}[/img]${s}`;
      if (r.level) s = `[${r.level}]${s}[/${r.level}]`;
      if (r.italic) s = `[i]${s}[/i]`;
      if (r.bold) s = `[b]${s}[/b]`;
      if (r.color) s = `[c=${r.color}]${s}[/c]`;
      return s;
    })
    .join("");
}

/** The text a reader sees, without formatting. */
export const plainText = (markup: string) =>
  parseRich(markup)
    .map((r) => r.text)
    .join("");
