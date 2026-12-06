import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Megaphone, Star, StarOff, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AuthorLine } from "@/components/user-avatar";
import { ServerBadge, ServerFilterBar, ServerPicker } from "@/components/server-tag";
import { matchesServer, type ServerFilter, type ServerId } from "@/lib/servers";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/me";
import { canModerate } from "@/lib/permissions";

export const Route = createFileRoute("/_authenticated/_app/avisos")({
  head: () => ({ meta: [{ title: "Avisos e atualizações — MiauCraft" }] }),
  component: News,
});

function News() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const staff = !!me && canModerate(me.role);
  const [text, setText] = useState("");
  const [server, setServer] = useState<ServerId>("ambos");
  const [filter, setFilter] = useState<ServerFilter>("todos");

  const list = useQuery({
    queryKey: ["announcements-all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("announcements")
        .select("id, content, active, server, created_at, author:profiles(id, display_name, avatar_url)")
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
  const onError = (e: Error) => toast.error(e.message);

  const create = useMutation({
    mutationFn: async () => {
      if (!me) return;
      if (text.trim().length < 3) throw new Error("Escreva o aviso.");
      const { error } = await supabase.from("announcements").insert({ author_id: me.id, content: text.trim(), server });
      if (error) throw error;
    },
    onSuccess: () => {
      setText("");
      toast.success("Aviso publicado para todos!");
      refresh();
    },
    onError,
  });

  const highlight = useMutation({
    mutationFn: async (v: { id: string; active: boolean }) => {
      const { error } = await supabase.from("announcements").update({ active: v.active }).eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("announcements").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError,
  });

  const shown = (list.data ?? []).filter((a) => matchesServer(a.server, filter));

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="title-marker text-3xl font-bold">Avisos e atualizações</h1>
      <ServerFilterBar value={filter} onChange={setFilter} />
      {staff && (
        <form
          className="space-y-2 rounded-sm border border-border bg-card p-4 shadow-block"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
        >
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Novidade do servidor, atualização do site, recado importante…"
            aria-label="Novo aviso"
            rows={3}
            maxLength={2000}
          />
          <ServerPicker value={server} onChange={setServer} />
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">Fica em destaque no topo do site e todos são avisados no sininho.</p>
            <Button type="submit" disabled={create.isPending}>
              Publicar aviso
            </Button>
          </div>
        </form>
      )}
      {list.isLoading && <p className="text-muted-foreground">Carregando…</p>}
      {list.data && shown.length === 0 && (
        <p className="rounded-sm border border-border bg-card/60 p-8 text-center text-muted-foreground">
          Nenhum aviso por enquanto.
        </p>
      )}
      {shown.map((a) => (
        <article key={a.id} className="space-y-3 rounded-sm border border-border bg-card p-4 shadow-block">
          <div className="flex items-start justify-between gap-2">
            <AuthorLine author={a.author} at={a.created_at} />
            <div className="flex items-center gap-2">
              <ServerBadge server={a.server} />
              {a.active && (
                <span className="flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-accent-foreground">
                  <Megaphone className="size-3" /> Em destaque
                </span>
              )}
              {staff && (
                <>
                  <button
                    aria-label={a.active ? "Tirar do destaque" : "Colocar em destaque"}
                    title={a.active ? "Tirar do destaque" : "Colocar em destaque"}
                    className="text-muted-foreground hover:text-primary"
                    onClick={() => highlight.mutate({ id: a.id, active: !a.active })}
                  >
                    {a.active ? <StarOff className="size-4" /> : <Star className="size-4" />}
                  </button>
                  <button
                    aria-label="Apagar aviso"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => {
                      if (window.confirm("Apagar este aviso?")) remove.mutate(a.id);
                    }}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </>
              )}
            </div>
          </div>
          <p className="whitespace-pre-wrap break-words">{a.content}</p>
        </article>
      ))}
    </div>
  );
}
