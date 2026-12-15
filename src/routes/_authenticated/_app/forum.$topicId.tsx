import { MemberName } from "@/components/member-name";
import { confirmAction } from "@/components/confirm";
import { Loading } from "@/components/loading";
import { friendlyError } from "@/lib/errors";
import { AdminCrown } from "@/components/role-badge";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, MessageSquare, Reply, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { type Author, timeAgo, UserAvatar } from "@/components/user-avatar";
import { VoteButtons } from "@/components/vote-buttons";
import { supabase } from "@/integrations/supabase/client";
import { myVote, nextVote, scoreOf, sortBy, type SortMode } from "@/lib/forum";
import { useMe } from "@/lib/me";
import { canModerate } from "@/lib/permissions";

export const Route = createFileRoute("/_authenticated/_app/forum/$topicId")({
  head: () => ({ meta: [
    { title: "Tópico — MiauCraft" },
    { name: "description", content: "Converse e responda aos tópicos do fórum do MiauCraft." },
    { property: "og:title", content: "Tópico — MiauCraft" },
    { property: "og:description", content: "Converse e responda aos tópicos do fórum do MiauCraft." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Topic,
});

const CATEGORIES: Record<string, string> = { sugestao: "Sugestão", duvida: "Dúvida", geral: "Geral" };
const fail = (e: Error) => toast.error(friendlyError(e));

type ReplyRow = {
  id: string;
  body: string;
  created_at: string;
  author_id: string;
  parent_id: string | null;
  author: Author;
  forum_reply_votes: { user_id: string; value: number }[];
  score: number;
};

function Topic() {
  const { topicId } = Route.useParams();
  const { data: me } = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sort, setSort] = useState<SortMode>("top");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const topic = useQuery({
    queryKey: ["topic", topicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("forum_topics")
        .select("*, author:profiles!forum_topics_author_id_fkey(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font), forum_topic_votes(user_id, value)")
        .eq("id", topicId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const replies = useQuery({
    queryKey: ["replies", topicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("forum_replies")
        .select(
          "id, body, created_at, author_id, parent_id, author:profiles!forum_replies_author_id_fkey(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font), forum_reply_votes(user_id, value)",
        )
        .eq("topic_id", topicId)
        .order("created_at")
        .limit(1000);
      if (error) throw error;
      return data.map((r) => ({ ...r, score: scoreOf(r.forum_reply_votes) })) as ReplyRow[];
    },
  });
  const refreshReplies = () => {
    qc.invalidateQueries({ queryKey: ["replies", topicId] });
    qc.invalidateQueries({ queryKey: ["topics"] });
  };

  const reply = useMutation({
    mutationFn: async (v: { body: string; parent_id: string | null }) => {
      if (!me || !v.body.trim()) return;
      const { error } = await supabase
        .from("forum_replies")
        .insert({ topic_id: topicId, author_id: me.id, body: v.body.trim(), parent_id: v.parent_id });
      if (error) throw new Error("Não foi possível enviar o comentário.");
    },
    onSuccess: (_d, v) => {
      if (v.parent_id) {
        setReplyTo(null);
        setReplyText("");
      } else setText("");
      refreshReplies();
    },
    onError: fail,
  });

  const removeReply = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("forum_replies").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refreshReplies,
    onError: fail,
  });

  const removeTopic = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("forum_topics").delete().eq("id", topicId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["topics"] });
      navigate({ to: "/forum" });
    },
    onError: fail,
  });

  const voteTopic = useMutation({
    mutationFn: async (value: number) => {
      if (!me) return;
      const { error } =
        value === 0
          ? await supabase.from("forum_topic_votes").delete().eq("topic_id", topicId).eq("user_id", me.id)
          : await supabase
              .from("forum_topic_votes")
              .upsert({ topic_id: topicId, user_id: me.id, value }, { onConflict: "topic_id,user_id" });
      if (error) throw new Error("Não foi possível registrar o voto.");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["topic", topicId] });
      qc.invalidateQueries({ queryKey: ["topics"] });
    },
    onError: fail,
  });

  const voteReply = useMutation({
    mutationFn: async (v: { id: string; value: number }) => {
      if (!me) return;
      const { error } =
        v.value === 0
          ? await supabase.from("forum_reply_votes").delete().eq("reply_id", v.id).eq("user_id", me.id)
          : await supabase
              .from("forum_reply_votes")
              .upsert({ reply_id: v.id, user_id: me.id, value: v.value }, { onConflict: "reply_id,user_id" });
      if (error) throw new Error("Não foi possível registrar o voto.");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["replies", topicId] }),
    onError: fail,
  });

  const canDelete = (authorId: string) => !!me && (authorId === me.id || canModerate(me.role));
  const all = replies.data ?? [];
  const ids = new Set(all.map((r) => r.id));
  const childrenOf = (parent: string | null) =>
    sortBy(
      all.filter((r) => (parent ? r.parent_id === parent : !r.parent_id || !ids.has(r.parent_id))),
      sort,
    );

  const comment = (r: ReplyRow, depth: number) => {
    const kids = childrenOf(r.id);
    const name = r.author?.display_name ?? "Jogador";
    const closed = !!collapsed[r.id];
    return (
      <div key={r.id} className="flex gap-2">
        <div className="flex flex-col items-center">
          <UserAvatar name={name} path={r.author?.avatar_url ?? null} frame={r.author?.avatar_frame ?? null} className="size-7 rounded-full text-xs" />
          <button
            type="button"
            aria-label={closed ? "Mostrar conversa" : "Esconder conversa"}
            onClick={() => setCollapsed((c) => ({ ...c, [r.id]: !closed }))}
            className="group mt-1 flex w-4 flex-1 justify-center"
          >
            <span className="w-px bg-border group-hover:w-0.5 group-hover:bg-primary" />
          </button>
        </div>
        <div className="min-w-0 flex-1 pb-2">
          <p className="flex flex-wrap items-center gap-x-1.5 pt-1 text-xs text-muted-foreground">
            {r.author ? (
              <Link to="/membro/$userId" params={{ userId: r.author.id }} className="font-bold text-foreground hover:underline">
                <MemberName profile={r.author} />
              </Link>
            ) : (
              <MemberName profile={r.author} className="font-bold text-foreground" />
            )}
            <AdminCrown userId={r.author?.id} />
            <span>· {timeAgo(r.created_at)}</span>
            {closed && <span>· {kids.length} {kids.length === 1 ? "resposta escondida" : "respostas escondidas"}</span>}
          </p>
          {!closed && (
            <>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm">{r.body}</p>
              <div className="mt-1 flex flex-wrap items-center gap-1 text-xs font-bold text-muted-foreground">
                <VoteButtons
                  score={r.score}
                  mine={myVote(r.forum_reply_votes, me?.id)}
                  disabled={voteReply.isPending}
                  onVote={(clicked) =>
                    voteReply.mutate({ id: r.id, value: nextVote(myVote(r.forum_reply_votes, me?.id), clicked) })
                  }
                />
                <button
                  type="button"
                  className="flex items-center gap-1 rounded-full px-2 py-1 hover:bg-muted"
                  onClick={() => {
                    setReplyTo(replyTo === r.id ? null : r.id);
                    setReplyText("");
                  }}
                >
                  <Reply className="size-4" /> Responder
                </button>
                {canDelete(r.author_id) && (
                  <button
                    type="button"
                    className="flex items-center gap-1 rounded-full px-2 py-1 hover:bg-muted hover:text-destructive"
                    onClick={() => void confirmAction("Apagar esta resposta?").then((ok) => { if (ok) removeReply.mutate(r.id); })}
                  >
                    <Trash2 className="size-4" /> Excluir
                  </button>
                )}
              </div>
              {replyTo === r.id && (
                <form
                  className="mt-2 space-y-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    reply.mutate({ body: replyText, parent_id: r.id });
                  }}
                >
                  <Textarea
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={`Responder ${name}…`}
                    aria-label="Resposta ao comentário"
                    rows={2}
                    maxLength={4000}
                    autoFocus
                  />
                  <div className="flex justify-end gap-2">
                    <Button type="button" size="sm" variant="ghost" onClick={() => setReplyTo(null)}>
                      Cancelar
                    </Button>
                    <Button type="submit" size="sm" disabled={reply.isPending || !replyText.trim()}>
                      Responder
                    </Button>
                  </div>
                </form>
              )}
              {kids.length > 0 && <div className={depth < 6 ? "mt-2" : "-ml-9 mt-2"}>{kids.map((k) => comment(k, depth + 1))}</div>}
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link to="/forum" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Voltar ao fórum
      </Link>
      {topic.isLoading && <Loading />}
      {!topic.isLoading && !topic.data && <p className="text-muted-foreground">Tópico não encontrado.</p>}
      {topic.data && (
        <>
          <article className="flex overflow-hidden rounded-sm border border-border bg-card">
            <div className="bg-muted/50 px-1.5 py-3">
              <VoteButtons
                vertical
                score={scoreOf(topic.data.forum_topic_votes)}
                mine={myVote(topic.data.forum_topic_votes, me?.id)}
                disabled={voteTopic.isPending}
                onVote={(clicked) => voteTopic.mutate(nextVote(myVote(topic.data!.forum_topic_votes, me?.id), clicked))}
              />
            </div>
            <div className="min-w-0 flex-1 space-y-2 p-4">
              <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                <span className="rounded-full bg-secondary px-2 py-0.5 font-bold text-secondary-foreground">
                  {CATEGORIES[topic.data.category] ?? "Geral"}
                </span>
                <span>por</span>
                {topic.data.author ? (
                  <Link
                    to="/membro/$userId"
                    params={{ userId: topic.data.author.id }}
                    className="font-semibold text-foreground hover:underline"
                  >
                    <MemberName profile={topic.data.author} />
                  </Link>
                ) : (
                  <span>Jogador</span>
                )}
                <AdminCrown userId={topic.data.author?.id} />
                <span>· {timeAgo(topic.data.created_at)}</span>
              </p>
              <h1 className="break-words text-2xl font-bold leading-tight">{topic.data.title}</h1>
              {topic.data.body && <p className="whitespace-pre-wrap break-words">{topic.data.body}</p>}
              <div className="flex items-center gap-3 pt-1 text-xs font-bold text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <MessageSquare className="size-4" /> {all.length} {all.length === 1 ? "comentário" : "comentários"}
                </span>
                {canDelete(topic.data.author_id) && (
                  <button
                    type="button"
                    className="flex items-center gap-1 rounded-full px-2 py-1 hover:bg-muted hover:text-destructive"
                    onClick={() => void confirmAction("Apagar este tópico?", "As respostas também serão apagadas.").then((ok) => { if (ok) removeTopic.mutate(); })}
                  >
                    <Trash2 className="size-4" /> Excluir tópico
                  </button>
                )}
              </div>
            </div>
          </article>

          <section className="space-y-4 rounded-sm border border-border bg-card p-4">
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                reply.mutate({ body: text, parent_id: null });
              }}
            >
              <Textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="O que você acha?"
                aria-label="Comentário"
                rows={3}
                maxLength={4000}
              />
              <div className="flex justify-end">
                <Button type="submit" disabled={reply.isPending || !text.trim()}>
                  Comentar
                </Button>
              </div>
            </form>

            <label className="flex items-center gap-2 border-t border-border pt-3 text-xs font-bold text-muted-foreground">
              Ordenar por
              <select
                className="field w-auto py-1"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortMode)}
              >
                <option value="top">Melhores</option>
                <option value="new">Novos</option>
                <option value="hot">Em alta</option>
              </select>
            </label>

            {replies.data?.length === 0 && <p className="text-sm text-muted-foreground">Ninguém comentou ainda. Seja a primeira pessoa!</p>}
            <div>{childrenOf(null).map((r) => comment(r, 0))}</div>
          </section>
        </>
      )}
    </div>
  );
}
