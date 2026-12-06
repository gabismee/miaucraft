import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ImagePlus, MessageSquare, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AuthorLine, StoredImage } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { uploadImage } from "@/lib/media";
import { useMe } from "@/lib/me";
import { canModerate } from "@/lib/permissions";

export const Route = createFileRoute("/_authenticated/_app/feed")({
  head: () => ({ meta: [{ title: "Publicações — SmiauP" }] }),
  component: Feed,
});

const fail = (e: unknown) => toast.error(e instanceof Error ? e.message : "Algo deu errado.");

function Feed() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const posts = useQuery({
    queryKey: ["posts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("posts")
        .select("id, content, image_url, created_at, author_id, author:profiles(id, display_name, avatar_url), post_comments(count)")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      if (!me) return;
      if (!text.trim() && !file) throw new Error("Escreva algo ou escolha uma imagem.");
      const image_url = file ? await uploadImage(me.id, file) : null;
      const { error } = await supabase.from("posts").insert({ author_id: me.id, content: text.trim(), image_url });
      if (error) throw error;
    },
    onSuccess: () => {
      setText("");
      setFile(null);
      qc.invalidateQueries({ queryKey: ["posts"] });
    },
    onError: fail,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("posts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["posts"] }),
    onError: fail,
  });

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-3xl font-bold">Publicações</h1>
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          create.mutate();
        }}
        className="space-y-3 rounded-sm border border-border bg-card p-4 shadow-block"
      >
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="O que você construiu hoje?"
          maxLength={2000}
          rows={3}
        />
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex cursor-pointer items-center gap-2 rounded-sm border border-input px-3 py-1.5 text-sm hover:bg-muted">
            <ImagePlus className="size-4" /> Imagem
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          {file && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              {file.name}
              <button type="button" onClick={() => setFile(null)} aria-label="Remover imagem">
                <X className="size-3" />
              </button>
            </span>
          )}
          <Button type="submit" className="ml-auto" disabled={create.isPending}>
            {create.isPending ? "Publicando…" : "Publicar"}
          </Button>
        </div>
      </form>

      {posts.isLoading && <p className="text-muted-foreground">Carregando…</p>}
      {posts.data?.length === 0 && (
        <p className="rounded-sm border border-dashed border-border p-8 text-center text-muted-foreground">
          Ainda não há publicações. Seja a primeira pessoa a postar!
        </p>
      )}
      {posts.data?.map((p) => (
        <article key={p.id} className="space-y-3 rounded-sm border border-border bg-card p-4">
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
          <Comments postId={p.id} count={p.post_comments[0]?.count ?? 0} />
        </article>
      ))}
    </div>
  );
}

function Comments({ postId, count }: { postId: string; count: number }) {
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
    <div className="border-t border-border pt-2">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <MessageSquare className="size-4" />
        {count} {count === 1 ? "comentário" : "comentários"}
      </button>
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
