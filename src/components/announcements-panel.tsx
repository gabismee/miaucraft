import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loading } from "@/components/loading";
import { friendlyError } from "@/lib/errors";
import { confirmAction } from "@/components/confirm";
import { Megaphone, Pencil, Plus, Star, StarOff, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { LikeButton } from "@/components/like-button";
import { ServerBadge, ServerPicker } from "@/components/server-tag";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AuthorLine } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/me";
import { canPostAnnouncements } from "@/lib/permissions";
import { isServer, matchesServer, type ServerFilter, type ServerId } from "@/lib/servers";

const MAX = 2000;

/** The announcements: everyone reads and likes; only ADMs write, edit, highlight and delete. */
export function AnnouncementsPanel({ filter }: { filter: ServerFilter }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const admin = !!me && canPostAnnouncements(me.role);
  // `id: null` is a new announcement; otherwise the one being edited.
  const [form, setForm] = useState<{ id: string | null; text: string; server: ServerId } | null>(null);

  const list = useQuery({
    queryKey: ["announcements-all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("announcements")
        .select("id, content, active, server, created_at, author:profiles!announcements_author_id_fkey(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font), announcement_likes(user_id)")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["announcements-all"] });
    qc.invalidateQueries({ queryKey: ["announcements"] });
  };
  const onError = (e: Error) => toast.error(friendlyError(e));

  const save = useMutation({
    mutationFn: async () => {
      if (!me || !form) return;
      const content = form.text.trim();
      if (content.length < 3) throw new Error("Escreva o aviso.");
      const { error } = form.id
        ? await supabase.from("announcements").update({ content, server: form.server }).eq("id", form.id)
        : await supabase.from("announcements").insert({ author_id: me.id, content, server: form.server });
      if (error) throw new Error("Não foi possível salvar o aviso.");
    },
    onSuccess: () => {
      toast.success(form?.id ? "Aviso atualizado." : "Aviso publicado para todos!");
      setForm(null);
      refresh();
    },
    onError,
  });

  const highlight = useMutation({
    mutationFn: async (v: { id: string; active: boolean }) => {
      const { error } = await supabase.from("announcements").update({ active: v.active }).eq("id", v.id);
      if (error) throw new Error("Não foi possível mudar o destaque.");
    },
    onSuccess: refresh,
    onError,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("announcements").delete().eq("id", id);
      if (error) throw new Error("Não foi possível apagar o aviso.");
    },
    onSuccess: refresh,
    onError,
  });

  // Each member adds or removes only their own like.
  const like = useMutation({
    mutationFn: async (v: { id: string; on: boolean }) => {
      if (!me) return;
      const { error } = v.on
        ? await supabase.from("announcement_likes").insert({ announcement_id: v.id, user_id: me.id })
        : await supabase.from("announcement_likes").delete().eq("announcement_id", v.id).eq("user_id", me.id);
      if (error) throw new Error("Não foi possível curtir o aviso.");
    },
    onSuccess: refresh,
    onError,
  });

  const shown = (list.data ?? []).filter((a) => matchesServer(a.server, filter));

  return (
    <section className="space-y-4" aria-labelledby="avisos-titulo">
      <div className="flex items-center justify-between gap-3">
        <h2 id="avisos-titulo" className="flex items-center gap-2 text-xl font-semibold">
          <Megaphone className="size-5 text-primary" /> Avisos
        </h2>
        {admin && (
          <Button
            size="sm"
            variant={form ? "outline" : "default"}
            onClick={() => setForm(form ? null : { id: null, text: "", server: "ambos" })}
          >
            {form ? "Cancelar" : (<><Plus /> Novo aviso</>)}
          </Button>
        )}
      </div>
      {admin && form && (
        <form
          className="space-y-2 rounded-sm border border-border bg-card p-4 shadow-block"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <p className="text-sm font-bold">{form.id ? "Editar aviso" : "Novo aviso"}</p>
          <Textarea
            value={form.text}
            onChange={(e) => setForm({ ...form, text: e.target.value })}
            placeholder="Novidade do servidor, atualização do site, recado importante…"
            aria-label="Texto do aviso"
            rows={3}
            maxLength={MAX}
          />
          <ServerPicker value={form.server} onChange={(server) => setForm({ ...form, server })} />
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {form.id ? "A mudança aparece para todos na hora." : "Fica em destaque no topo do site e todos são avisados no sininho."}
            </p>
            <Button type="submit" disabled={save.isPending}>
              {form.id ? "Salvar" : "Publicar aviso"}
            </Button>
          </div>
        </form>
      )}
      {list.isLoading && <Loading />}
      {list.data && shown.length === 0 && (
        <p className="rounded-sm border border-border bg-card/60 p-8 text-center text-muted-foreground">Nenhum aviso por enquanto.</p>
      )}
      {shown.map((a) => {
        const liked = !!me && a.announcement_likes.some((l) => l.user_id === me.id);
        return (
          <article key={a.id} className="space-y-3 rounded-sm border border-border bg-card p-4 shadow-block">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <AuthorLine author={a.author} at={a.created_at} />
              <div className="flex items-center gap-2">
                <ServerBadge server={a.server} />
                {a.active && (
                  <span className="flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-accent-foreground">
                    <Megaphone className="size-3" /> Em destaque
                  </span>
                )}
              </div>
            </div>
            <p className="whitespace-pre-wrap break-words">{a.content}</p>
            <div className="flex items-center gap-1 border-t border-border pt-2">
              <LikeButton
                liked={liked}
                count={a.announcement_likes.length}
                disabled={like.isPending}
                label="este aviso"
                onToggle={() => like.mutate({ id: a.id, on: !liked })}
              />
              {admin && (
                <div className="ml-auto flex items-center gap-3 text-muted-foreground">
                  <button
                    aria-label={a.active ? "Tirar do destaque" : "Colocar em destaque"}
                    title={a.active ? "Tirar do destaque" : "Colocar em destaque"}
                    className="hover:text-primary"
                    onClick={() => highlight.mutate({ id: a.id, active: !a.active })}
                  >
                    {a.active ? <StarOff className="size-4" /> : <Star className="size-4" />}
                  </button>
                  <button
                    aria-label="Editar aviso"
                    className="hover:text-primary"
                    onClick={() => {
                      setForm({ id: a.id, text: a.content, server: isServer(a.server) ? a.server : "ambos" });
                      document.getElementById("avisos-titulo")?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                  >
                    <Pencil className="size-4" />
                  </button>
                  <button
                    aria-label="Apagar aviso"
                    className="hover:text-destructive"
                    onClick={() => {
                      void confirmAction("Apagar este aviso?").then((ok) => { if (ok) remove.mutate(a.id); });
                    }}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              )}
            </div>
          </article>
        );
      })}
    </section>
  );
}
