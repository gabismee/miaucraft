import { Bold, Eraser, Italic, Palette } from "lucide-react";
import { useEffect, useRef } from "react";
import { colorHex, colorKey, parseRich, type Run, TEXT_COLORS, toHex, toMarkup } from "@/lib/rich-text";
import { cn } from "@/lib/utils";

/** Shows formatted post text (bold, italic, color). */
export function RichText({ value, className }: { value: string; className?: string }) {
  return (
    <p className={cn("whitespace-pre-wrap break-words", className)}>
      {parseRich(value).map((r, i) => {
        const hex = colorHex(r.color);
        return (
          <span key={i} className={cn(r.bold && "font-extrabold", r.italic && "italic")} style={hex ? { color: hex } : undefined}>
            {r.text}
          </span>
        );
      })}
    </p>
  );
}

type Style = Omit<Run, "text">;

/** Reads what was typed in the editor into formatted runs. */
function readEditor(root: HTMLElement): Run[] {
  // Text painted back with the normal text color counts as "no color".
  const defaultHex = toHex(getComputedStyle(root).color);
  const out: Run[] = [];
  const walk = (node: Node, style: Style) => {
    if (node.nodeType === Node.TEXT_NODE) {
      out.push({ text: node.textContent ?? "", ...style });
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    const tag = node.tagName;
    if (tag === "BR") {
      const onlyChild = node.parentElement !== root && node.parentElement?.childNodes.length === 1;
      if (!onlyChild) out.push({ text: "\n", ...style });
      return;
    }
    const s = { ...style };
    const weight = node.style.fontWeight;
    if (tag === "B" || tag === "STRONG" || weight === "bold" || Number(weight) >= 600) s.bold = true;
    else if (weight === "normal") s.bold = false;
    if (tag === "I" || tag === "EM" || node.style.fontStyle === "italic") s.italic = true;
    const rawColor = node.getAttribute("color") || node.style.color;
    if (rawColor) s.color = toHex(rawColor) === defaultHex ? null : colorKey(rawColor);
    if ((tag === "DIV" || tag === "P") && node !== root && out.length > 0) out.push({ text: "\n", ...style });
    node.childNodes.forEach((child) => walk(child, s));
  };
  walk(root, { bold: false, italic: false, color: null });
  return out;
}

/** Text box where the member selects text and makes it bold, italic or colored. */
export function RichEditor({
  onChange,
  placeholder,
  initial,
}: {
  onChange: (markup: string) => void;
  placeholder: string;
  /** Formatted text to start with (a saved draft). */
  initial?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  // Rebuild the saved formatting with DOM nodes (never as HTML).
  useEffect(() => {
    const el = ref.current;
    if (!el || !initial) return;
    el.replaceChildren(
      ...parseRich(initial).map((r) => {
        const span = document.createElement("span");
        span.textContent = r.text;
        if (r.bold) span.style.fontWeight = "bold";
        if (r.italic) span.style.fontStyle = "italic";
        const hex = colorHex(r.color);
        if (hex) span.style.color = hex;
        return span;
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const emit = () => {
    const el = ref.current;
    if (!el) return;
    if (!el.textContent) el.innerHTML = "";
    onChange(toMarkup(readEditor(el)).trim());
  };

  // The color picker takes the focus away, so remember what was selected.
  const saved = useRef<Range | null>(null);
  const remember = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && ref.current?.contains(sel.anchorNode)) saved.current = sel.getRangeAt(0).cloneRange();
  };

  const run = (command: string, value?: string) => {
    ref.current?.focus();
    const sel = window.getSelection();
    if (saved.current && sel) {
      sel.removeAllRanges();
      sel.addRange(saved.current);
    }
    document.execCommand("styleWithCSS", false, "false");
    document.execCommand(command, false, value);
    remember();
    emit();
  };

  // Keep the text selected while clicking a toolbar button.
  const keep = (e: React.MouseEvent) => e.preventDefault();
  const tool = "flex size-8 items-center justify-center rounded-full hover:bg-muted";

  return (
    <div className="rounded-sm border border-input bg-background focus-within:border-primary">
      <div className="flex flex-wrap items-center gap-1 border-b border-border px-2 py-1.5">
        <button type="button" className={tool} aria-label="Negrito" title="Negrito" onMouseDown={keep} onClick={() => run("bold")}>
          <Bold className="size-4" />
        </button>
        <button type="button" className={tool} aria-label="Itálico" title="Itálico" onMouseDown={keep} onClick={() => run("italic")}>
          <Italic className="size-4" />
        </button>
        <span className="mx-1 h-5 w-px bg-border" />
        {TEXT_COLORS.map((c) => (
          <button
            key={c.key}
            type="button"
            aria-label={`Cor ${c.label}`}
            title={c.label}
            onMouseDown={keep}
            onClick={() => run("foreColor", c.hex)}
            className="size-6 rounded-full border border-card shadow-sm ring-1 ring-border transition-transform hover:scale-110"
            style={{ backgroundColor: c.hex }}
          />
        ))}
        <label className={tool + " relative cursor-pointer"} title="Escolher outra cor">
          <Palette className="size-4" />
          <input
            type="color"
            aria-label="Escolher outra cor"
            className="absolute inset-0 size-full cursor-pointer opacity-0"
            onChange={(e) => run("foreColor", e.target.value)}
          />
        </label>
        <button
          type="button"
          className={tool}
          aria-label="Tirar a cor"
          title="Tirar a cor"
          onMouseDown={keep}
          onClick={() => run("foreColor", ref.current ? getComputedStyle(ref.current).color : "inherit")}
        >
          <Eraser className="size-4" />
        </button>
      </div>
      <div
        ref={ref}
        role="textbox"
        aria-multiline="true"
        aria-label={placeholder}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={() => {
          remember();
          emit();
        }}
        onKeyUp={remember}
        onMouseUp={remember}
        onBlur={remember}
        onPaste={(e) => {
          e.preventDefault();
          document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
        }}
        className="min-h-24 whitespace-pre-wrap break-words px-3 py-2 text-sm outline-none empty:before:text-muted-foreground empty:before:content-[attr(data-placeholder)]"
      />
    </div>
  );
}
