import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AuthorLine } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/me";
import { canModerate } from "@/lib/permissions";

export const Route = createFileRoute("/_authenticated/_app/forum/$topicId")({
  head: () => ({ meta: [{ title: "Tópico — SmiauP" }] }),
  component: Topic,
});

function Topic() {
  const { topicId } = Route.useParams();
  const { data: me } = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [text, setText] = useState("");

  const topic = useQuery({
    queryKey: ["topic", topicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("forum_topics")
        .select("*, author:profiles(id, display_name, avatar_url)")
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
        .select("id, body, created_at, author_id, author:profiles(id, display_name, avatar_url)")
        .eq("topic_id", topicId)
        .order("created_at")
        .limit(500);
      if (error) throw error;
      return data;
    },
  });

  const reply = useMutation({
    mutationFn: async () => {
      if (!me || !text.trim()) return;
      const { error } = await supabase
        .from("forum_replies")
        .insert({ topic_id: topicId, author_id: me.id, body: text.trim() });
      if (error) throw error;
    },
    onSuccess: () => {
      setText("");
      qc.invalidateQueries({ queryKey: ["replies", topicId] });
      qc.invalidateQueries({ queryKey: ["topics"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const removeReply = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("forum_replies").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["replies", topicId] }),
    onError: (e) => toast.error(e.message),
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
    onError: (e) => toast.error(e.message),
  });

  const canDelete = (authorId: string) => !!me && (authorId === me.id || canModerate(me.role));

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link to="/forum" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Voltar ao fórum
      </Link>
      {topic.isLoading && <p className="text-muted-foreground">Carregando…</p>}
      {!topic.isLoading && !topic.data && <p className="text-muted-foreground">Tópico não encontrado.</p>}
      {topic.data && (
        <>
          <article className="space-y-3 rounded-sm border-2 border-border bg-card p-5 shadow-block">
            <div className="flex items-start justify-between gap-2">
              <h1 className="text-2xl font-bold">{topic.data.title}</h1>
              {canDelete(topic.data.author_id) && (
                <Button variant="ghost" size="icon" aria-label="Excluir tópico" onClick={() => removeTopic.mutate()}>
                  <Trash2 />
                </Button>
              )}
            </div>
            <AuthorLine author={topic.data.author} at={topic.data.created_at} />
            {topic.data.body && <p className="whitespace-pre-wrap break-words">{topic.data.body}</p>}
          </article>

          <h2 className="text-lg font-semibold">Respostas</h2>
          {replies.data?.length === 0 && <p className="text-sm text-muted-foreground">Ninguém respondeu ainda.</p>}
          {replies.data?.map((r) => (
            <div key={r.id} className="rounded-sm border-2 border-border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <AuthorLine author={r.author} at={r.created_at} />
                {canDelete(r.author_id) && (
                  <button aria-label="Excluir resposta" onClick={() => removeReply.mutate(r.id)}>
                    <Trash2 className="size-4 text-muted-foreground hover:text-destructive" />
                  </button>
                )}
              </div>
              <p className="mt-2 whitespace-pre-wrap break-words">{r.body}</p>
            </div>
          ))}

          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              reply.mutate();
            }}
          >
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Escreva sua resposta…"
              rows={3}
              maxLength={4000}
            />
            <Button type="submit" disabled={reply.isPending || !text.trim()}>
              Responder
            </Button>
          </form>
        </>
      )}
    </div>
  );
}
