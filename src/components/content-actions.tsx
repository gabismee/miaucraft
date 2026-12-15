import { MemberName } from "@/components/member-name";
import { Loading } from "@/components/loading";
import { friendlyError } from "@/lib/errors";
import { confirmAction } from "@/components/confirm";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bookmark, CornerDownRight, Heart, MessageSquare, Pencil, Reply, Repeat2, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type Author, AuthorLine, timeAgo } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/me";
import { canModerate } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { CommentAudio } from "@/components/comment-audio";
import { AudioMessage } from "@/components/voice-message";

export type ContentKind = "quiz" | "wiki";

/** What every quiz and wiki query embeds: likes, reposts, comment count and the viewer's own save. */
export type Social = {
  content_likes: { user_id: string }[];
  content_reposts: { user_id: string }[];
  /** Only the signed-in member's own save is ever visible here. */
  content_saves: { user_id: string }[];
  content_comments: { count: number }[];
};

const fail = (e: unknown) => toast.error(friendlyError(e));
const pill = "flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold transition-transform active:scale-90";
const column = (kind: ContentKind) => (kind === "quiz" ? "quiz_id" : "wiki_id");
const NAME: Record<ContentKind, string> = { quiz: "quiz", wiki: "wiki" };

/** Everything that shows a quiz or a wiki is refreshed after a like, save, repost or comment. */
function useRefreshContent() {
  const qc = useQueryClient();
  return () => {
    for (const key of ["quizzes", "quiz", "wiki", "content-reposts"]) qc.invalidateQueries({ queryKey: [key] });
  };
}

/** Like, repost and save buttons of a quiz or wiki; `commentsLink` adds the comment count leading to its page. */
export function ContentActions({
  kind,
  id,
  social,
  commentsLink = false,
}: {
  kind: ContentKind;
  id: string;
  social: Social;
  commentsLink?: boolean;
}) {
  const { data: me } = useMe();
  const refresh = useRefreshContent();
  const liked = !!me && social.content_likes.some((l) => l.user_id === me.id);
  const reposted = !!me && social.content_reposts.some((r) => r.user_id === me.id);
  const saved = social.content_saves.length > 0;
  const comments = social.content_comments[0]?.count ?? 0;

  // Each member adds or removes only their own like, repost or save.
  const toggle = useMutation({
    mutationFn: async (v: { table: "content_likes" | "content_reposts" | "content_saves"; on: boolean; done?: string }) => {
      if (!me) return;
      // The three tables have the same shape, so one typed call serves them all.
      const table = supabase.from(v.table as "content_likes");
      const { error } = v.on
        ? await table.insert(kind === "quiz" ? { quiz_id: id, user_id: me.id } : { wiki_id: id, user_id: me.id })
        : await table.delete().eq(column(kind), id).eq("user_id", me.id);
      if (error) throw new Error("Não foi possível fazer isso agora. Tente de novo.");
      if (v.done) toast.success(v.done);
    },
    onSuccess: refresh,
    onError: fail,
  });

  return (
    <div className="flex flex-wrap items-center gap-1">
      <button
        type="button"
        aria-pressed={liked}
        aria-label={liked ? `Descurtir ${NAME[kind]}` : `Curtir ${NAME[kind]}`}
        disabled={toggle.isPending}
        onClick={() => toggle.mutate({ table: "content_likes", on: !liked })}
        className={cn(pill, liked ? "bg-accent text-primary" : "text-muted-foreground hover:bg-muted")}
      >
        <Heart className={cn("size-4", liked && "fill-primary")} />
        {social.content_likes.length}
      </button>
      <button
        type="button"
        aria-pressed={reposted}
        aria-label={reposted ? "Desfazer republicação" : `Republicar ${NAME[kind]}`}
        disabled={toggle.isPending}
        onClick={() =>
          toggle.mutate({
            table: "content_reposts",
            on: !reposted,
            done: reposted ? "Republicação desfeita." : "Republicado no seu perfil!",
          })
        }
        className={cn(pill, reposted ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:bg-muted")}
      >
        <Repeat2 className="size-4" />
        {social.content_reposts.length}
      </button>
      <button
        type="button"
        aria-pressed={saved}
        aria-label={saved ? "Tirar dos salvos" : `Salvar ${NAME[kind]}`}
        disabled={toggle.isPending}
        onClick={() =>
          toggle.mutate({
            table: "content_saves",
            on: !saved,
            done: saved ? "Removido dos salvos." : "Salvo. Veja em Posts → Salvos.",
          })
        }
        className={cn(pill, saved ? "bg-accent text-primary" : "text-muted-foreground hover:bg-muted")}
      >
        <Bookmark className={cn("size-4", saved && "fill-primary")} />
        {saved ? "Salvo" : "Salvar"}
      </button>
      {commentsLink &&
        (kind === "quiz" ? (
          <Link to="/quizzes/$quizId" params={{ quizId: id }} hash="comentarios" className={cn(pill, "text-muted-foreground hover:bg-muted")}>
            <MessageSquare className="size-4" /> {comments}
            <span className="sr-only">{comments === 1 ? "comentário" : "comentários"}</span>
          </Link>
        ) : (
          <Link to="/wiki/$entryId" params={{ entryId: id }} hash="comentarios" className={cn(pill, "text-muted-foreground hover:bg-muted")}>
            <MessageSquare className="size-4" /> {comments}
            <span className="sr-only">{comments === 1 ? "comentário" : "comentários"}</span>
          </Link>
        ))}
    </div>
  );
}

/** "Fulano republicou" above a quiz or wiki someone shared. */
export function RepostLine({ author, at }: { author: Author; at: string }) {
  return (
    <p className="flex items-center gap-1.5 text-xs font-bold text-secondary-foreground">
      <Repeat2 className="size-4" />
      {author ? (
        <Link to="/membro/$userId" params={{ userId: author.id }} className="hover:underline">
          <MemberName profile={author} />
        </Link>
      ) : (
        "Jogador"
      )}{" "}
      republicou · {timeAgo(at)}
    </p>
  );
}

/** The comments of a quiz or wiki: everyone writes, the author edits, author and moderation delete. */
export function ContentComments({ kind, id }: { kind: ContentKind; id: string }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const refreshContent = useRefreshContent();
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);

  const comments = useQuery({
    queryKey: ["content-comments", kind, id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("content_comments")
        .select("id, content, audio_url, audio_seconds, created_at, edited_at, author_id, reply_to, author:profiles!content_comments_author_id_fkey(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font)")
        .eq(column(kind), id)
        .order("created_at")
        .limit(300);
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["content-comments", kind, id] });
    refreshContent();
  };

  const add = useMutation({
    mutationFn: async () => {
      const content = text.trim();
      if (!me || !content) return;
      const { error } = await supabase
        .from("content_comments")
        .insert(kind === "quiz" ? { quiz_id: id, author_id: me.id, content, reply_to: replyTo } : { wiki_id: id, author_id: me.id, content, reply_to: replyTo });
      if (error) throw new Error("Não foi possível enviar o comentário.");
    },
    onSuccess: () => {
      setText("");
      setReplyTo(null);
      refresh();
    },
    onError: fail,
  });

  const edit = useMutation({
    mutationFn: async () => {
      if (!editing || !editing.text.trim()) return;
      const { error } = await supabase.from("content_comments").update({ content: editing.text.trim() }).eq("id", editing.id);
      if (error) throw new Error("Não foi possível salvar o comentário.");
    },
    onSuccess: () => {
      setEditing(null);
      refresh();
    },
    onError: fail,
  });

  const addAudio = async (audio: { audio_url: string; audio_seconds: number }) => {
    if (!me) throw new Error("Entre na sua conta para comentar.");
    const row = { author_id: me.id, content: "", reply_to: replyTo, ...audio };
    const { error } = await supabase.from("content_comments").insert(kind === "quiz" ? { quiz_id: id, ...row } : { wiki_id: id, ...row });
    if (error) throw error;
    setReplyTo(null);
    refresh();
  };

  const remove = useMutation({
    mutationFn: async (commentId: string) => {
      const { error } = await supabase.from("content_comments").delete().eq("id", commentId);
      if (error) throw new Error("Não foi possível apagar o comentário.");
    },
    onSuccess: refresh,
    onError: fail,
  });

  const total = comments.data?.length ?? 0;
  const roots = (comments.data ?? []).filter((c) => !c.reply_to);
  const repliesOf = (id: string) => (comments.data ?? []).filter((c) => c.reply_to === id);

  return (
    <section id="comentarios" className="scroll-mt-32 space-y-3 rounded-sm border border-border bg-card p-4 shadow-block">
      <h2 className="flex items-center gap-2 text-xl font-semibold">
        <MessageSquare className="size-5 text-primary" /> {total} {total === 1 ? "comentário" : "comentários"}
      </h2>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate();
        }}
      >
        <Input
          className="min-w-0 flex-1"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={replyTo ? "Escreva uma resposta…" : "Escreva um comentário…"}
          aria-label="Novo comentário"
          maxLength={1000}
        />
        {me && !replyTo && <CommentAudio userId={me.id} disabled={add.isPending} onSave={addAudio} />}
        <Button type="submit" disabled={add.isPending || !text.trim()}>
          {replyTo ? "Responder" : "Enviar"}
        </Button>
        {replyTo && (
          <Button type="button" size="sm" variant="ghost" onClick={() => setReplyTo(null)}>
            Cancelar
          </Button>
        )}
      </form>
      {comments.isLoading && <Loading />}
      {comments.data?.length === 0 && <p className="text-sm text-muted-foreground">Ninguém comentou ainda.</p>}
      {roots.map((c) => (
        <div key={c.id} className="space-y-2">
          <div className="rounded-sm bg-muted p-3">
            <div className="flex items-start justify-between gap-2">
              <AuthorLine author={c.author} at={c.created_at} />
              <div className="flex gap-2">
                {me && c.author_id === me.id && !c.audio_url && (
                  <button aria-label="Editar comentário" onClick={() => setEditing({ id: c.id, text: c.content })}>
                    <Pencil className="size-4 text-muted-foreground hover:text-primary" />
                  </button>
                )}
                {me && (c.author_id === me.id || canModerate(me.role)) && (
                  <button
                    aria-label="Excluir comentário"
                    onClick={() => {
                      void confirmAction("Excluir este comentário?").then((ok) => { if (ok) remove.mutate(c.id); });
                    }}
                  >
                    <Trash2 className="size-4 text-muted-foreground hover:text-destructive" />
                  </button>
                )}
                <button
                  aria-label="Responder comentário"
                  className="rounded-full p-1.5 hover:bg-muted hover:text-primary"
                  onClick={() => setReplyTo(replyTo === c.id ? null : c.id)}
                >
                  <Reply className="size-4" />
                </button>
              </div>
            </div>
            {editing?.id === c.id ? (
              <form
                className="mt-2 flex flex-wrap gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  edit.mutate();
                }}
              >
                <Input
                  autoFocus
                  aria-label="Texto do comentário"
                  className="min-w-40 flex-1 bg-card"
                  value={editing.text}
                  maxLength={1000}
                  onChange={(e) => setEditing({ id: c.id, text: e.target.value })}
                />
                <Button type="submit" size="sm" disabled={edit.isPending || !editing.text.trim()}>
                  Salvar
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>
                  Cancelar
                </Button>
              </form>
            ) : (
              <p className="mt-2 whitespace-pre-wrap break-words text-sm">
                {c.content}
                {c.edited_at && <span className="text-xs text-muted-foreground"> (editado)</span>}
              </p>
            )}
            {c.audio_url && c.audio_seconds && <AudioMessage path={c.audio_url} seconds={c.audio_seconds} label="áudio do comentário" className="mt-2" />}
          </div>
          {repliesOf(c.id).map((r) => (
            <div key={r.id} className="rounded-sm bg-muted/60 p-3 pl-4 border-l-2 border-l-primary/40">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <AuthorLine author={r.author} at={r.created_at} />
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">resposta</p>
                </div>
                <div className="flex gap-2">
                  {me && r.author_id === me.id && !r.audio_url && (
                    <button aria-label="Editar resposta" onClick={() => setEditing({ id: r.id, text: r.content })}>
                      <Pencil className="size-4 text-muted-foreground hover:text-primary" />
                    </button>
                  )}
                  {me && (r.author_id === me.id || canModerate(me.role)) && (
                    <button
                      aria-label="Excluir resposta"
                      onClick={() => {
                        void confirmAction("Excluir resposta?").then((ok) => { if (ok) remove.mutate(r.id); });
                      }}
                    >
                      <Trash2 className="size-4 text-muted-foreground hover:text-destructive" />
                    </button>
                  )}
                </div>
              </div>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm">
                {r.content}
                {r.edited_at && <span className="text-xs text-muted-foreground"> (editado)</span>}
              </p>
              {r.audio_url && r.audio_seconds && <AudioMessage path={r.audio_url} seconds={r.audio_seconds} label="áudio da resposta" className="mt-2" />}
            </div>
          ))}
          {replyTo === c.id && (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                add.mutate();
              }}
            >
              <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                <CornerDownRight className="size-3.5" /> Respondendo {c.author?.display_name ?? "Jogador"}
              </p>
              <Input
                value={text}
                onChange={(e) => setText(e.target.value)}
                aria-label="Resposta ao comentário"
                maxLength={1000}
                autoFocus
              />
              {me && <CommentAudio key={c.id} userId={me.id} disabled={add.isPending} onSave={addAudio} />}
              <div className="flex justify-end gap-2">
                <Button type="button" size="sm" variant="ghost" onClick={() => setReplyTo(null)}>
                  Cancelar
                </Button>
                <Button type="submit" size="sm" disabled={add.isPending || !text.trim()}>
                  Responder
                </Button>
              </div>
            </form>
          )}
        </div>
      ))}
    </section>
  );
}
