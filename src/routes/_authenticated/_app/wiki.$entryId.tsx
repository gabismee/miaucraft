import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loading } from "@/components/loading";
import { friendlyError } from "@/lib/errors";
import { confirmAction } from "@/components/confirm";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ImagePlus, Pencil, Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ContentActions, ContentComments } from "@/components/content-actions";
import { PostedSticker, StickerField } from "@/components/post-extras";
import { RichEditor, RichText } from "@/components/rich-text";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthorLine, StoredImage, timeAgo } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { uploadImage } from "@/lib/media";
import { useMe } from "@/lib/me";
import { canModerate } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { WIKI_LIMITS, wikiLetters } from "@/lib/wiki";

export const Route = createFileRoute("/_authenticated/_app/wiki/$entryId")({
  head: () => ({ meta: [
    { title: "Página da wiki — MiauCraft" },
    { name: "description", content: "Explore uma wiki criada pelos membros do MiauCraft." },
    { property: "og:title", content: "Página da wiki — MiauCraft" },
    { property: "og:description", content: "Explore uma wiki criada pelos membros do MiauCraft." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: WikiEntry,
});

function WikiEntry() {
  const { entryId } = Route.useParams();
  const { data: me } = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<{ title: string; category: string; body: string; image: string | null; file: File | null; stickerId: string | null } | null>(null);

  const entry = useQuery({
    queryKey: ["wiki", entryId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("wiki_entries")
        .select(
          "*, sticker:stickers(id, image_url, name), author:profiles!wiki_entries_author_id_fkey(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font), content_likes(user_id), content_reposts(user_id), content_saves(user_id), content_comments(count)",
        )
        .eq("id", entryId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  // Only who wrote the page changes it.
  const save = useMutation({
    mutationFn: async () => {
      if (!me || !draft) return;
      if (draft.title.trim().length < 2) throw new Error("Dê um título à página.");
      const letters = wikiLetters(draft.body);
      if (!letters) throw new Error("Escreva o conteúdo da página.");
      if (letters > WIKI_LIMITS.body) throw new Error(`O texto pode ter no máximo ${WIKI_LIMITS.body.toLocaleString("pt-BR")} letras.`);
      const image_url = draft.file ? await uploadImage(me.id, draft.file) : draft.image;
      const { error } = await supabase
        .from("wiki_entries")
        .update({ title: draft.title.trim(), category: draft.category.trim(), body: draft.body, image_url, sticker_id: draft.stickerId, updated_at: new Date().toISOString() })
        .eq("id", entryId);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      setDraft(null);
      qc.invalidateQueries({ queryKey: ["wiki"] });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("wiki_entries").delete().eq("id", entryId);
      if (error) throw new Error("Não foi possível apagar a página.");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["wiki"] });
      navigate({ to: "/feed", search: { tipo: "wiki" } });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  if (entry.isLoading) return <Loading />;
  if (!entry.data) return <p className="text-muted-foreground">Página não encontrada.</p>;
  const e = entry.data;
  const mine = me?.id === e.author_id;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link to="/feed" search={{ tipo: "wiki" }} className="flex w-fit items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Wikis
      </Link>
      {draft ? (
        <form
          className="space-y-3 rounded-sm border border-border bg-card p-4 shadow-block"
          onSubmit={(ev) => {
            ev.preventDefault();
            save.mutate();
          }}
        >
          <Input value={draft.title} onChange={(ev) => setDraft({ ...draft, title: ev.target.value })} aria-label="Título da página" maxLength={WIKI_LIMITS.title} />
          <Input
            value={draft.category}
            onChange={(ev) => setDraft({ ...draft, category: ev.target.value })}
            placeholder="Categoria"
            aria-label="Categoria da página"
            maxLength={WIKI_LIMITS.category}
          />
          <RichEditor initial={e.body} onChange={(body) => setDraft((d) => (d ? { ...d, body } : d))} placeholder="Conteúdo da página" />
          <p
            aria-live="polite"
            className={cn(
              "text-right text-xs font-bold",
              wikiLetters(draft.body) > WIKI_LIMITS.body ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {wikiLetters(draft.body).toLocaleString("pt-BR")}/{WIKI_LIMITS.body.toLocaleString("pt-BR")} letras
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-full border border-input px-3 py-1.5 text-sm font-semibold hover:bg-muted">
              <ImagePlus className="size-4" /> {draft.image || draft.file ? "Trocar imagem" : "Imagem de capa"}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(ev) => setDraft({ ...draft, file: ev.target.files?.[0] ?? null })}
              />
            </label>
            {(draft.file || draft.image) && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                {draft.file?.name ?? "Imagem atual"}
                <button type="button" onClick={() => setDraft({ ...draft, file: null, image: null })} aria-label="Remover imagem">
                  <X className="size-3" />
                </button>
              </span>
            )}
            <StickerField value={draft.stickerId} onChange={(stickerId) => setDraft((d) => (d ? { ...d, stickerId } : d))} />
            <Button type="button" variant="ghost" className="ml-auto" onClick={() => setDraft(null)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Salvando…" : "Salvar"}
            </Button>
          </div>
        </form>
      ) : (
        <article className="space-y-4 rounded-sm border border-border bg-card p-4 shadow-block">
          {e.image_url && <StoredImage path={e.image_url} alt={`Imagem da página ${e.title}`} />}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              {e.category && <p className="text-xs font-bold uppercase tracking-wide text-secondary-foreground">{e.category}</p>}
              <h1 className="break-words text-3xl font-bold">{e.title}</h1>
            </div>
            {me && (mine || canModerate(me.role)) && (
              <div className="flex shrink-0">
                {mine && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Editar página"
                    onClick={() => setDraft({ title: e.title, category: e.category, body: e.body, image: e.image_url, file: null, stickerId: e.sticker_id })}
                  >
                    <Pencil />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Apagar página"
                  onClick={() => {
                    void confirmAction(`Apagar a página "${e.title}"?`).then((ok) => { if (ok) remove.mutate(); });
                  }}
                >
                  <Trash2 />
                </Button>
              </div>
            )}
          </div>
          <RichText value={e.body} className="leading-relaxed" />
          {e.sticker && <PostedSticker sticker={e.sticker} />}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <AuthorLine author={e.author} at={e.created_at} />
            {e.updated_at !== e.created_at && <p className="text-xs text-muted-foreground">Atualizada {timeAgo(e.updated_at)}</p>}
          </div>
          <div className="border-t border-border pt-2">
            <ContentActions kind="wiki" id={e.id} social={e} />
          </div>
        </article>
      )}
      {!draft && <ContentComments kind="wiki" id={e.id} />}
    </div>
  );
}
