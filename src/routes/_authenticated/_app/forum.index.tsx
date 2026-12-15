import { MemberName } from "@/components/member-name";
import { Loading } from "@/components/loading";
import { friendlyError } from "@/lib/errors";
import { AdminCrown } from "@/components/role-badge";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Clock, Flame, MessageSquare, Plus, TrendingUp } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { timeAgo, UserAvatar } from "@/components/user-avatar";
import { VoteButtons } from "@/components/vote-buttons";
import { ServerBadge, ServerFilterBar, ServerPicker } from "@/components/server-tag";
import { matchesServer, type ServerFilter, type ServerId } from "@/lib/servers";
import { supabase } from "@/integrations/supabase/client";
import { myVote, nextVote, scoreOf, sortBy, type SortMode } from "@/lib/forum";
import { useMe } from "@/lib/me";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_app/forum/")({
  head: () => ({ meta: [
    { title: "Fórum — MiauCraft" },
    { name: "description", content: "Compartilhe sugestões, dúvidas e conversas no fórum do MiauCraft." },
    { property: "og:title", content: "Fórum — MiauCraft" },
    { property: "og:description", content: "Compartilhe sugestões, dúvidas e conversas no fórum do MiauCraft." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Forum,
});

export const CATEGORIES = { sugestao: "Sugestão", duvida: "Dúvida", geral: "Geral" } as const;
type Category = keyof typeof CATEGORIES;

const SORTS: { id: SortMode; label: string; icon: typeof Flame }[] = [
  { id: "hot", label: "Em alta", icon: Flame },
  { id: "new", label: "Novos", icon: Clock },
  { id: "top", label: "Mais votados", icon: TrendingUp },
];

function Forum() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Category | "todas">("todas");
  const [sort, setSort] = useState<SortMode>("hot");
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<Category>("geral");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [server, setServer] = useState<ServerId>("ambos");
  const [serverFilter, setServerFilter] = useState<ServerFilter>("todos");

  const topics = useQuery({
    queryKey: ["topics"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("forum_topics")
        .select(
          "id, title, body, category, server, created_at, author:profiles!forum_topics_author_id_fkey(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font), forum_replies(count), forum_topic_votes(user_id, value)",
        )
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data.map((t) => ({ ...t, score: scoreOf(t.forum_topic_votes) }));
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      if (!me) return;
      if (title.trim().length < 3) throw new Error("Dê um título ao tópico.");
      const { error } = await supabase
        .from("forum_topics")
        .insert({ author_id: me.id, category, server, title: title.trim(), body: body.trim() });
      if (error) throw error;
    },
    onSuccess: () => {
      setTitle("");
      setBody("");
      setOpen(false);
      setSort("new");
      qc.invalidateQueries({ queryKey: ["topics"] });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const vote = useMutation({
    mutationFn: async (v: { topicId: string; value: number }) => {
      if (!me) return;
      const { error } =
        v.value === 0
          ? await supabase.from("forum_topic_votes").delete().eq("topic_id", v.topicId).eq("user_id", me.id)
          : await supabase
              .from("forum_topic_votes")
              .upsert({ topic_id: v.topicId, user_id: me.id, value: v.value }, { onConflict: "topic_id,user_id" });
      if (error) throw new Error("Não foi possível registrar o voto.");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["topics"] }),
    onError: (e) => toast.error(friendlyError(e)),
  });

  const shown = sortBy(
    (topics.data ?? []).filter((t) => (filter === "todas" || t.category === filter) && matchesServer(t.server, serverFilter)),
    sort,
  );

  return (
    <div className="mx-auto grid max-w-5xl gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="space-y-3">
        <div className="flex items-center gap-3 rounded-sm border border-border bg-card p-2">
          {me && <UserAvatar name={me.profile?.display_name ?? "?"} path={me.profile?.avatar_url ?? null} frame={me.profile?.avatar_frame ?? null} className="rounded-full" />}
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-left text-sm text-muted-foreground hover:border-primary"
          >
            Criar tópico
          </button>
        </div>

        {open && (
          <form
            className="space-y-3 rounded-sm border border-border bg-card p-4"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
          >
            <div className="flex flex-wrap gap-2">
              {(Object.keys(CATEGORIES) as Category[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={category === k}
                  onClick={() => setCategory(k)}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-bold",
                    category === k ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-accent",
                  )}
                >
                  {CATEGORIES[k]}
                </button>
              ))}
            </div>
            <ServerPicker value={server} onChange={setServer} />
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título" aria-label="Título" maxLength={120} autoFocus />
            <Textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Texto (opcional)"
              aria-label="Texto do tópico"
              rows={5}
              maxLength={4000}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={create.isPending}>
                Publicar
              </Button>
            </div>
          </form>
        )}

        <div className="flex flex-wrap items-center gap-1 rounded-sm border border-border bg-card p-1.5">
          {SORTS.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={sort === s.id}
              onClick={() => setSort(s.id)}
              className={cn(
                "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold",
                sort === s.id ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted",
              )}
            >
              <s.icon className="size-4" /> {s.label}
            </button>
          ))}
        </div>

        {topics.isLoading && <Loading />}
        {topics.data && shown.length === 0 && (
          <p className="rounded-sm border border-border bg-card p-8 text-center text-muted-foreground">
            Nenhum tópico por aqui ainda.
          </p>
        )}
        <ul className="space-y-2">
          {shown.map((t) => (
            <li key={t.id} className="flex overflow-hidden rounded-sm border border-border bg-card hover:border-input">
              <div className="bg-muted/50 px-1.5 py-2">
                <VoteButtons
                  vertical
                  score={t.score}
                  mine={myVote(t.forum_topic_votes, me?.id)}
                  disabled={vote.isPending}
                  onVote={(clicked) => vote.mutate({ topicId: t.id, value: nextVote(myVote(t.forum_topic_votes, me?.id), clicked) })}
                />
              </div>
              <Link to="/forum/$topicId" params={{ topicId: t.id }} className="min-w-0 flex-1 p-3">
                <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                  <span className="rounded-full bg-secondary px-2 py-0.5 font-bold text-secondary-foreground">
                    {CATEGORIES[t.category as Category] ?? "Geral"}
                  </span>
                  <ServerBadge server={t.server} />
                  <span>
                    por <MemberName profile={t.author} className="font-semibold text-foreground" /> <AdminCrown userId={t.author?.id} />
                  </span>
                  <span>· {timeAgo(t.created_at)}</span>
                </p>
                <h2 className="mt-1 break-words text-lg font-semibold leading-snug">{t.title}</h2>
                {t.body && <p className="mt-1 line-clamp-3 whitespace-pre-wrap break-words text-sm text-muted-foreground">{t.body}</p>}
                <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                  <MessageSquare className="size-4" /> {t.forum_replies[0]?.count ?? 0}{" "}
                  {(t.forum_replies[0]?.count ?? 0) === 1 ? "comentário" : "comentários"}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <aside className="space-y-3 lg:sticky lg:top-32 lg:self-start">
        <section className="overflow-hidden rounded-sm border border-border bg-card">
          <h1 className="bg-primary px-4 py-2.5 text-base font-bold text-primary-foreground">Fórum do MiauCraft</h1>
          <div className="space-y-3 p-4 text-sm">
            <p className="text-muted-foreground">Sugestões, dúvidas e conversas do servidor. Vote no que achar mais útil.</p>
            <p>
              <span className="font-extrabold">{topics.data?.length ?? 0}</span>{" "}
              <span className="text-muted-foreground">tópicos</span>
            </p>
            <Button className="w-full" onClick={() => setOpen(true)}>
              <Plus /> Criar tópico
            </Button>
          </div>
        </section>
        <section className="space-y-2 rounded-sm border border-border bg-card p-4">
          <h2 className="text-sm font-bold">Servidor</h2>
          <ServerFilterBar value={serverFilter} onChange={setServerFilter} />
        </section>
        <section className="rounded-sm border border-border bg-card p-4">
          <h2 className="text-sm font-bold">Categorias</h2>
          <ul className="mt-2 space-y-1">
            {(["todas", ...Object.keys(CATEGORIES)] as (Category | "todas")[]).map((k) => (
              <li key={k}>
                <button
                  type="button"
                  aria-pressed={filter === k}
                  onClick={() => setFilter(k)}
                  className={cn(
                    "w-full rounded-md px-3 py-1.5 text-left text-sm font-semibold",
                    filter === k ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted",
                  )}
                >
                  {k === "todas" ? "Todas" : CATEGORIES[k]}
                </button>
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </div>
  );
}
