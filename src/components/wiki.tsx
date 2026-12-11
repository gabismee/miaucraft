import { MemberName } from "@/components/member-name";
import { Loading } from "@/components/loading";
import { friendlyError } from "@/lib/errors";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { BookOpen, ImagePlus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ContentActions } from "@/components/content-actions";
import { ContentTypeBadge } from "@/components/content-type-badge";
import { StickerField } from "@/components/post-extras";
import { ProfilePinButton } from "@/components/profile-pin";
import { RichEditor } from "@/components/rich-text";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { uploadImage, useSignedUrl } from "@/lib/media";
import { useMe } from "@/lib/me";
import { cn } from "@/lib/utils";
import { WIKI_LIMITS, wikiLetters } from "@/lib/wiki";

const subPill = (active: boolean) =>
  cn(
    "rounded-full px-3 py-1 text-xs font-bold",
    active ? "bg-accent text-accent-foreground ring-1 ring-primary" : "bg-muted text-muted-foreground hover:bg-accent",
  );

/** Every wiki page, newest first. */
export function useWikiEntries() {
  return useQuery({
    queryKey: ["wiki"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("wiki_entries")
        .select(
          "id, title, category, image_url, created_at, author_id, author:profiles!wiki_entries_author_id_fkey(id, display_name, name_color, name_color_2, name_font), content_likes(user_id), content_reposts(user_id), content_saves(user_id), content_comments(count)",
        )
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data;
    },
  });
}

export type WikiRow = NonNullable<ReturnType<typeof useWikiEntries>["data"]>[number];

export const wikiMatches = (e: WikiRow, term: string) =>
  !term || `${e.title} ${e.category}`.toLowerCase().includes(term.toLowerCase());

function Cover({ path, title, className }: { path: string | null; title: string; className?: string }) {
  const url = useSignedUrl(path);
  return url ? (
    <img loading="lazy" decoding="async" src={url} alt="" className={cn("object-cover", className)} />
  ) : (
    <div className={cn("flex items-center justify-center bg-accent font-display text-4xl font-bold text-accent-foreground", className)}>
      {title.slice(0, 1).toUpperCase()}
    </div>
  );
}

/** The fields to create a wiki page; opens the new page when it is created. */
export function WikiForm() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const list = useWikiEntries();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [stickerId, setStickerId] = useState<string | null>(null);
  const categories = [...new Set((list.data ?? []).map((e) => e.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const letters = wikiLetters(body);

  const create = useMutation({
    mutationFn: async () => {
      if (!me) return null;
      if (title.trim().length < 2) throw new Error("Dê um título à wiki.");
      if (!letters) throw new Error("Escreva o conteúdo da wiki.");
      if (letters > WIKI_LIMITS.body) throw new Error(`O texto pode ter no máximo ${WIKI_LIMITS.body.toLocaleString("pt-BR")} letras.`);
      const image_url = file ? await uploadImage(me.id, file) : null;
      const { data, error } = await supabase
        .from("wiki_entries")
        .insert({ author_id: me.id, title: title.trim(), category: category.trim(), body, image_url, sticker_id: stickerId })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      return data.id;
    },
    onSuccess: (id) => {
      qc.invalidateQueries({ queryKey: ["wiki"] });
      if (id) navigate({ to: "/wiki/$entryId", params: { entryId: id } });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate();
      }}
    >
      <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título (ex.: Como fazer uma farm de ferro)" aria-label="Título da wiki" maxLength={WIKI_LIMITS.title} />
      <Input
        value={category}
        onChange={(e) => setCategory(e.target.value)}
        placeholder="Categoria (ex.: Guias, Construções, Personagens)"
        aria-label="Categoria da wiki"
        maxLength={WIKI_LIMITS.category}
        list="wiki-categories"
      />
      <datalist id="wiki-categories">
        {categories.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <RichEditor onChange={setBody} placeholder="Escreva o conteúdo da wiki…" />
      <p
        aria-live="polite"
        className={cn("text-right text-xs font-bold", letters > WIKI_LIMITS.body ? "text-destructive" : "text-muted-foreground")}
      >
        {letters.toLocaleString("pt-BR")}/{WIKI_LIMITS.body.toLocaleString("pt-BR")} letras
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex cursor-pointer items-center gap-2 rounded-full border border-input px-3 py-1.5 text-sm font-semibold hover:bg-muted">
          <ImagePlus className="size-4" /> Imagem de capa
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        {file && (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            {file.name}
            <button type="button" onClick={() => setFile(null)} aria-label="Remover imagem">
              <X className="size-3" />
            </button>
          </span>
        )}
        <StickerField value={stickerId} onChange={setStickerId} />
        <Button type="submit" className="ml-auto" disabled={create.isPending || letters > WIKI_LIMITS.body}>
          {create.isPending ? "Criando…" : "Publicar wiki"}
        </Button>
      </div>
    </form>
  );
}

/** A wiki page as one line of the publications list. */
export function WikiFeedCard({ entry: e }: { entry: WikiRow }) {
  return (
    <article className="overflow-hidden rounded-sm border border-border bg-card shadow-block">
      <Link to="/wiki/$entryId" params={{ entryId: e.id }} className="flex hover:bg-muted/40">
        <Cover path={e.image_url} title={e.title} className="size-24 shrink-0" />
        <div className="min-w-0 flex-1 p-3">
          <ContentTypeBadge kind="wiki" />
          <h2 className="mt-1 line-clamp-2 break-words text-lg font-semibold">{e.title}</h2>
          <p className="truncate text-xs text-muted-foreground">
            {e.category ? `${e.category} · ` : ""}
            <MemberName profile={e.author} />
          </p>
        </div>
      </Link>
      <div className="flex flex-wrap items-center justify-between border-t border-border px-3 py-2">
        <ContentActions kind="wiki" id={e.id} social={e} commentsLink />
        <ProfilePinButton kind="wiki" id={e.id} authorId={e.author_id} />
      </div>
    </article>
  );
}

/** Wiki pages as a grid of covers: all of them, or only one member's (on their profile). */
export function WikiGrid({ search = "", authorId, emptyText }: { search?: string; authorId?: string; emptyText: string }) {
  const list = useWikiEntries();
  const [category, setCategory] = useState<string | null>(null);
  const mine = (list.data ?? []).filter((e) => !authorId || e.author_id === authorId);
  const categories = [...new Set(mine.map((e) => e.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const shown = mine.filter((e) => (!category || e.category === category) && wikiMatches(e, search));

  return (
    <div className="space-y-4">
      {categories.length > 1 && (
        <div className="flex flex-wrap gap-2">
          <button aria-pressed={!category} className={subPill(!category)} onClick={() => setCategory(null)}>
            Todas as categorias
          </button>
          {categories.map((c) => (
            <button key={c} aria-pressed={category === c} className={subPill(category === c)} onClick={() => setCategory(c)}>
              {c}
            </button>
          ))}
        </div>
      )}
      {list.isLoading && <Loading />}
      {list.data && shown.length === 0 && (
        <p className="flex flex-col items-center gap-2 rounded-sm border border-border bg-card/60 p-8 text-center text-muted-foreground">
          <BookOpen className="size-8" />
          {mine.length === 0 ? emptyText : "Nenhuma wiki encontrada."}
        </p>
      )}
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {shown.map((e) => (
          <li key={e.id} className="overflow-hidden rounded-sm border border-border bg-card">
            <Link
              to="/wiki/$entryId"
              params={{ entryId: e.id }}
              className="block overflow-hidden hover:bg-muted/40"
            >
              <Cover path={e.image_url} title={e.title} className="aspect-[4/3] w-full" />
              <div className="p-3">
                <h2 className="line-clamp-2 break-words font-semibold">{e.title}</h2>
                <p className="truncate text-xs text-muted-foreground">
                  {e.category ? `${e.category} · ` : ""}
                  <MemberName profile={e.author} />
                </p>
              </div>
            </Link>
            <div className="flex justify-end border-t border-border px-1"><ProfilePinButton kind="wiki" id={e.id} authorId={e.author_id} /></div>
          </li>
        ))}
      </ul>
    </div>
  );
}
