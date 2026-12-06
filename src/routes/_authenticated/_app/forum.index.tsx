import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { timeAgo } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/me";

export const Route = createFileRoute("/_authenticated/_app/forum/")({
  head: () => ({ meta: [{ title: "Fórum — SmiauP" }] }),
  component: Forum,
});

const CATEGORIES = { sugestao: "Sugestão", duvida: "Dúvida", geral: "Geral" } as const;
type Category = keyof typeof CATEGORIES;

function Forum() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Category | "todas">("todas");
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<Category>("sugestao");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const topics = useQuery({
    queryKey: ["topics"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("forum_topics")
        .select("id, title, category, created_at, author:profiles(display_name), forum_replies(count)")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      if (!me) return;
      if (title.trim().length < 3) throw new Error("Dê um título ao tópico.");
      const { error } = await supabase
        .from("forum_topics")
        .insert({ author_id: me.id, category, title: title.trim(), body: body.trim() });
      if (error) throw error;
    },
    onSuccess: () => {
      setTitle("");
      setBody("");
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["topics"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const shown = topics.data?.filter((t) => filter === "todas" || t.category === filter);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="title-marker text-3xl font-bold">Fórum</h1>
        <Button onClick={() => setOpen((o) => !o)}>{open ? "Cancelar" : "Novo tópico"}</Button>
      </div>

      {open && (
        <form
          className="space-y-3 rounded-sm border-2 border-border bg-card p-4 shadow-block"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
        >
          <select className="field" value={category} onChange={(e) => setCategory(e.target.value as Category)}>
            {Object.entries(CATEGORIES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título" maxLength={120} />
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Explique sua sugestão ou dúvida…"
            rows={4}
            maxLength={4000}
          />
          <Button type="submit" disabled={create.isPending}>
            Publicar tópico
          </Button>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        {(["todas", ...Object.keys(CATEGORIES)] as const).map((k) => (
          <Button key={k} size="sm" variant={filter === k ? "default" : "outline"} onClick={() => setFilter(k as Category | "todas")}>
            {k === "todas" ? "Todas" : CATEGORIES[k as Category]}
          </Button>
        ))}
      </div>

      {shown?.length === 0 && (
        <p className="rounded-sm border border-dashed border-border p-8 text-center text-muted-foreground">
          Nenhum tópico por aqui ainda.
        </p>
      )}
      <ul className="space-y-2">
        {shown?.map((t) => (
          <li key={t.id}>
            <Link
              to="/forum/$topicId"
              params={{ topicId: t.id }}
              className="block rounded-sm border-2 border-border bg-card p-4 hover:border-primary"
            >
              <span className="rounded-sm bg-secondary px-2 py-0.5 text-xs font-semibold text-secondary-foreground">
                {CATEGORIES[t.category as Category] ?? "Geral"}
              </span>
              <h2 className="mt-2 text-lg font-semibold">{t.title}</h2>
              <p className="text-xs text-muted-foreground">
                {t.author?.display_name ?? "Jogador"} · {timeAgo(t.created_at)} · {t.forum_replies[0]?.count ?? 0}{" "}
                respostas
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
