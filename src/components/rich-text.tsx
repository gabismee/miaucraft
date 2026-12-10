import { Bold, Eraser, Italic, Image as ImageIcon, Palette } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { colorHex, colorKey, parseRichWithImages, type Run, TEXT_COLORS, toHex, toMarkup } from "@/lib/rich-text";
import { cn } from "@/lib/utils";
import { uploadImage, useSignedUrl } from "@/lib/media";
import { useMe } from "@/lib/me";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/errors";
import { toast } from "sonner";

const HEADINGS: { id: "h1" | "h2" | "h3" | "h4"; label: string; text: string }[] = [
  { id: "h1", label: "Título 1", text: "H1" },
  { id: "h2", label: "Título 2", text: "H2" },
  { id: "h3", label: "Título 3", text: "H3" },
  { id: "h4", label: "Título 4", text: "H4" },
];

/** Images are private: the editor shows a temporary link, but the text keeps the storage path. */
async function signedUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from("media").createSignedUrl(path, 3600);
  return error ? null : data.signedUrl;
}

/** One inline image inside a rich text: loads its signed URL in its own hook. */
function InlineImage({ img }: { img: string }) {
  const url = useSignedUrl(img);
  if (!url) return <div className="my-3 rounded-sm bg-muted p-4 text-xs text-muted-foreground">Imagem</div>;
  return (
    <div className="my-3 flex flex-col items-center gap-1">
      <a href={url} target="_blank" rel="noreferrer" className="block w-fit max-w-full">
        <img
          loading="lazy"
          decoding="async"
          src={url}
          alt="Imagem da publicação"
          className="rounded-sm border border-border object-contain max-h-[24rem] w-full"
        />
      </a>
    </div>
  );
}

/** Shows formatted post text (bold, italic, color, headings and inline images). */
export function RichText({ value, className }: { value: string; className?: string }) {
  return (
    <div className={cn("whitespace-pre-wrap break-words", className)}>
      {parseRichWithImages(value).map((r, i, all) => {
        const hex = colorHex(r.color);
        // A heading already ends its line, so one line break right after it would show as an empty line.
        const text = all[i - 1]?.level && !r.level && r.text.startsWith("\n") ? r.text.slice(1) : r.text;
        if (r.img) return <InlineImage key={i} img={r.img} />;
        const Tag =
          r.level === "h1"
            ? "h1"
            : r.level === "h2"
              ? "h2"
              : r.level === "h3"
                ? "h3"
                : r.level === "h4"
                  ? "h4"
                  : "span";
        return (
          <Tag
            key={i}
            className={cn(
              r.level === "h1" && "text-2xl font-bold",
              r.level === "h2" && "text-xl font-semibold",
              r.level === "h3" && "text-lg font-semibold",
              r.level === "h4" && "text-base font-semibold",
              r.bold && "font-extrabold",
              r.italic && "italic",
            )}
            style={hex ? { color: hex } : undefined}
          >
            {text}
          </Tag>
        );
      })}
    </div>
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
    if (tag === "IMG") {
      const src = node.getAttribute("data-path") ?? node.getAttribute("src") ?? null;
      if (src) out.push({ text: "", bold: false, italic: false, color: null, level: null, img: src });
      return;
    }
    const s = { ...style };
    const weight = node.style.fontWeight;
    if (tag === "B" || tag === "STRONG" || weight === "bold" || Number(weight) >= 600) s.bold = true;
    else if (weight === "normal") s.bold = false;
    if (tag === "I" || tag === "EM" || node.style.fontStyle === "italic") s.italic = true;
    const rawColor = node.getAttribute("color") || node.style.color;
    if (rawColor) s.color = toHex(rawColor) === defaultHex ? null : colorKey(rawColor);
    if (/^H[1-4]$/.test(tag)) s.level = tag.toLowerCase() as "h1" | "h2" | "h3" | "h4";
    if ((tag === "DIV" || tag === "P") && node !== root && out.length > 0) out.push({ text: "\n", ...style });
    node.childNodes.forEach((child) => walk(child, s));
  };
  walk(root, { bold: false, italic: false, color: null, level: null, img: null });
  return out;
}

/** Text box where the member selects text and makes it bold, italic, colored, headed or adds inline images. */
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
  const { data: me } = useMe();
  const [uploading, setUploading] = useState(false);
  // The color picker takes the focus away, so remember what was selected.
  const saved = useRef<Range | null>(null);

  // Always remember the latest selection made inside the box (mouse drag, shift+arrows, double click…).
  useEffect(() => {
    const onSelection = () => {
      const sel = window.getSelection();
      const box = ref.current;
      if (!box || !sel || sel.rangeCount === 0) return;
      if (box.contains(sel.anchorNode) && box.contains(sel.focusNode)) saved.current = sel.getRangeAt(0).cloneRange();
    };
    document.addEventListener("selectionchange", onSelection);
    return () => document.removeEventListener("selectionchange", onSelection);
  }, []);

  // Rebuild the saved formatting with DOM nodes (never as HTML).
  useEffect(() => {
    const el = ref.current;
    if (!el || !initial) return;
    const fragment = document.createDocumentFragment();
    for (const r of parseRichWithImages(initial)) {
      const el = r.level ? document.createElement(r.level) : document.createElement("span");
      el.textContent = r.text;
      if (r.bold) el.style.fontWeight = "bold";
      if (r.italic) el.style.fontStyle = "italic";
      const hex = colorHex(r.color);
      if (hex) el.style.color = hex;
      fragment.appendChild(el);
      if (r.img) {
        const img = document.createElement("img");
        img.setAttribute("data-path", r.img);
        img.alt = "Imagem";
        img.style.cssText = "display:block;max-width:100%;max-height:16rem;margin:8px auto;";
        void signedUrl(r.img).then((url) => {
          if (url) img.src = url;
        });
        fragment.appendChild(img);
      }
    }
    el.replaceChildren(...Array.from(fragment.childNodes));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const emit = () => {
    const el = ref.current;
    if (!el) return;
    if (!el.textContent && !el.querySelector("img")) el.innerHTML = "";
    onChange(toMarkup(readEditor(el)).trim());
  };

  const insertImage = async () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    return new Promise<void>((resolve) => {
      input.onchange = async (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        const box = ref.current;
        if (!file || !me || !box) {
          resolve();
          return;
        }
        setUploading(true);
        try {
          const path = await uploadImage(me.id, file);
          const url = await signedUrl(path);
          box.focus();
          const sel = window.getSelection();
          // Back to where the cursor was, or the end of the text when it was never placed.
          const range =
            saved.current ??
            (() => {
              const r = document.createRange();
              r.selectNodeContents(box);
              r.collapse(false);
              return r;
            })();
          sel?.removeAllRanges();
          sel?.addRange(range);
          document.execCommand(
            "insertHTML",
            false,
            `<img src="${url ?? ""}" data-path="${path}" alt="Imagem" style="display:block;max-width:100%;max-height:16rem;margin:8px auto;">`,
          );
          remember();
          emit();
        } catch (err) {
          toast.error(friendlyError(err));
        } finally {
          setUploading(false);
        }
        resolve();
      };
      input.click();
    });
  };

  const remember = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && ref.current?.contains(sel.anchorNode))
      saved.current = sel.getRangeAt(0).cloneRange();
  };

  /** The selection the buttons act on: the live one if text is selected in the box, else the last one remembered. */
  const restoreSelection = () => {
    const box = ref.current;
    const sel = window.getSelection();
    if (!box || !sel) return;
    box.focus();
    const live = sel.rangeCount > 0 && box.contains(sel.anchorNode) && box.contains(sel.focusNode) && !sel.isCollapsed;
    if (live) return;
    if (saved.current) {
      sel.removeAllRanges();
      sel.addRange(saved.current);
    }
  };

  const run = (command: string, value?: string) => {
    restoreSelection();
    document.execCommand("styleWithCSS", false, "false");
    document.execCommand(command, false, value);
    remember();
    emit();
  };

  const setHeading = (level: "h1" | "h2" | "h3" | "h4" | null) => {
    restoreSelection();
    // Clicking the heading that is already applied turns it back into normal text.
    const current = String(document.queryCommandValue("formatBlock") || "")
      .toLowerCase()
      .replace(/[<>]/g, "");
    document.execCommand("formatBlock", false, level && current !== level ? `<${level}>` : "div");
    remember();
    emit();
  };

  // Keep the text selected while clicking a toolbar button.
  const keep = (e: React.MouseEvent) => e.preventDefault();
  const tool = "flex size-8 items-center justify-center rounded-full hover:bg-muted";

  return (
    <div className="rounded-sm border border-input bg-background focus-within:border-primary">
      <div className="flex flex-wrap items-center gap-1 border-b border-border px-2 py-1.5">
        <button
          type="button"
          className={tool}
          aria-label="Negrito"
          title="Negrito"
          onMouseDown={keep}
          onClick={() => run("bold")}
        >
          <Bold className="size-4" />
        </button>
        <button
          type="button"
          className={tool}
          aria-label="Itálico"
          title="Itálico"
          onMouseDown={keep}
          onClick={() => run("italic")}
        >
          <Italic className="size-4" />
        </button>
        <span className="mx-1 h-5 w-px bg-border" />
        {HEADINGS.map((h) => (
          <button
            key={h.id}
            type="button"
            className={tool}
            aria-label={h.label}
            title={h.label}
            onMouseDown={keep}
            onClick={() => setHeading(h.id)}
          >
            <span className="text-xs font-extrabold">{h.text}</span>
          </button>
        ))}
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
        <span className="mx-1 h-5 w-px bg-border" />
        <button
          type="button"
          className={tool}
          disabled={uploading || !me}
          aria-label="Imagem no texto"
          title="Imagem no texto"
          onMouseDown={keep}
          onClick={insertImage}
        >
          <ImageIcon className="size-4" />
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
        className="min-h-24 whitespace-pre-wrap break-words px-3 py-2 text-sm outline-none empty:before:text-muted-foreground empty:before:content-[attr(data-placeholder)] [&_h1]:my-1 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:my-1 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:my-1 [&_h3]:text-lg [&_h3]:font-semibold [&_h4]:my-1 [&_h4]:text-base [&_h4]:font-semibold [&_img]:mx-auto [&_img]:my-2 [&_img]:block [&_img]:max-h-64 [&_img]:max-w-full"
      />
    </div>
  );
}
