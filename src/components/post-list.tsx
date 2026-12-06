import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, MessageSquare, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthorLine, StoredImage } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/me";
import { canModerate } from "@/lib/permissions";
import { cn } from "@/lib/utils";

const fail = (e: unknown) => toast.error(e instanceof Error ? e.message : "Algo deu errado.");

/** Posts (newest first) with likes and comments; pass authorId to show one member's posts. */
export function PostList({ authorId, emptyText }: { authorId?: string; emptyText: string }) {
  const { data: me } = useMe();
  const qc = useQueryClient();

  const posts = useQuery({
    queryKey: ["posts", authorId ?? "all"],
    queryFn: async () => {
      let q = supabase
        .from("posts")
        .select(
          "id, content, image_url, created_at, author_id, author:profiles!posts_author_id_fkey(id, display_name, avatar_url), post_comments(count), post_likes(user_id)",
        )
        .order("created_at", { ascending: false })
        .limit(50);
      if (authorId) q = q.eq("author_id", authorId);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["posts"] });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("posts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: fail,
  });

  const like = useMutation({
    mutationFn: async (v: { postId: string; liked: boolean }) => {
      if (!me) return;
      const { error } = v.liked
        ? await supabase.from("post_likes").delete().eq("post_id", v.postId).eq("user_id", me.id)
        : await supabase.from("post_likes").insert({ post_id: v.postId, user_id: me.id });
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: fail,
  });

  return (
    <div className="space-y-5">
      {posts.isLoading && <p className="text-muted-foreground">Carregando…</p>}
      {posts.data?.length === 0 && (
        <p className="rounded-sm border-2 border-dashed border-border bg-card/60 p-8 text-center text-muted-foreground">
          {emptyText}
        </p>
      )}
      {posts.data?.map((p) => {
        const liked = !!me && p.post_likes.some((l) => l.user_id === me.id);
        return (
          <article key={p.id} className="space-y-3 rounded-sm border-2 border-border bg-card p-4 shadow-block">
            <div className="flex items-start justify-between gap-2">
              <AuthorLine author={p.author} at={p.created_at} />
              {me && (p.author_id === me.id || canModerate(me.role)) && (
                <Button variant="ghost" size="icon" aria-label="Excluir publicação" onClick={() => remove.mutate(p.id)}>
                  <Trash2 />
                </Button>
              )}
            </div>
            {p.content && <p className="whitespace-pre-wrap break-words">{p.content}</p>}
            {p.image_url && <StoredImage path={p.image_url} alt="Imagem da publicação" />}
            <div className="border-t-2 border-dashed border-border pt-2">
              <Comments
                postId={p.id}
                count={p.post_comments[0]?.count ?? 0}
                likeButton={
                  <button
                    aria-pressed={liked}
                    aria-label={liked ? "Descurtir" : "Curtir"}
                    disabled={like.isPending}
                    onClick={() => like.mutate({ postId: p.id, liked })}
                    className={cn(
                      "flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold transition-transform active:scale-90",
                      liked ? "bg-accent text-primary" : "text-muted-foreground hover:bg-muted",
                    )}
                  >
                    <Heart className={cn("size-4", liked && "fill-primary")} />
                    {p.post_likes.length}
                  </button>
                }
              />
            </div>
          </article>
        );
      })}
    </div>
  );
}

function Comments({ postId, count, likeButton }: { postId: string; count: number; likeButton: React.ReactNode }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");

  const comments = useQuery({
    queryKey: ["comments", postId],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("post_comments")
        .select("id, content, created_at, author_id, author:profiles(id, display_name, avatar_url)")
        .eq("post_id", postId)
        .order("created_at")
        .limit(200);
      if (error) throw error;
      return data;
    },
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["comments", postId] });
    qc.invalidateQueries({ queryKey: ["posts"] });
  };

  const add = useMutation({
    mutationFn: async () => {
      if (!me || !text.trim()) return;
      const { error } = await supabase
        .from("post_comments")
        .insert({ post_id: postId, author_id: me.id, content: text.trim() });
      if (error) throw error;
    },
    onSuccess: () => {
      setText("");
      refresh();
    },
    onError: fail,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("post_comments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: fail,
  });

  return (
    <div>
      <div className="flex items-center gap-2">
        {likeButton}
        <button
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold text-muted-foreground hover:bg-muted"
        >
          <MessageSquare className="size-4" />
          {count} {count === 1 ? "comentário" : "comentários"}
        </button>
      </div>
      {open && (
        <div className="mt-3 space-y-3">
          {comments.data?.map((c) => (
            <div key={c.id} className="rounded-sm bg-muted p-3">
              <div className="flex items-start justify-between gap-2">
                <AuthorLine author={c.author} at={c.created_at} />
                {me && (c.author_id === me.id || canModerate(me.role)) && (
                  <button aria-label="Excluir comentário" onClick={() => remove.mutate(c.id)}>
                    <Trash2 className="size-4 text-muted-foreground hover:text-destructive" />
                  </button>
                )}
              </div>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm">{c.content}</p>
            </div>
          ))}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              add.mutate();
            }}
          >
            <Input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Escreva um comentário…"
              maxLength={1000}
            />
            <Button type="submit" disabled={add.isPending || !text.trim()}>
              Enviar
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
