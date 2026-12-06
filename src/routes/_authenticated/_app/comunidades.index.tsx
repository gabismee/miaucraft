import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/me";
import { canModerate } from "@/lib/permissions";
import { useUnread } from "@/lib/unread";

export const Route = createFileRoute("/_authenticated/_app/comunidades/")({
  head: () => ({ meta: [{ title: "Comunidades — SmiauP" }] }),
  component: Communities,
});

function Communities() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const unread = useUnread();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [topic, setTopic] = useState("");
  const [description, setDescription] = useState("");

  const list = useQuery({
    queryKey: ["communities"],
    queryFn: async () => {
      const { data, error } = await supabase.from("communities").select("*").order("created_at").limit(200);
      if (error) throw error;
      return data;
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      if (!me) return;
      if (name.trim().length < 2 || topic.trim().length < 2) throw new Error("Informe o nome e o assunto da comunidade.");
      const { error } = await supabase.from("communities").insert({
        created_by: me.id,
        name: name.trim(),
        topic: topic.trim(),
        description: description.trim(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setName("");
      setTopic("");
      setDescription("");
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["communities"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("communities").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["communities"] }),
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="title-marker text-3xl font-bold">Comunidades</h1>
        <Button variant={open ? "outline" : "gold"} onClick={() => setOpen((o) => !o)}>
          {open ? "Cancelar" : (<><Plus /> Criar comunidade</>)}
        </Button>
      </div>
      {open && (
        <form
          className="space-y-3 rounded-sm border-2 border-border bg-card p-4 shadow-block"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
        >
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome (ex.: Redstone)" maxLength={40} />
          <Input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Assunto único da comunidade (ex.: Redstone)"
            maxLength={60}
          />
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descrição curta"
            maxLength={200}
          />
          <Button type="submit" disabled={create.isPending}>
            Criar
          </Button>
        </form>
      )}
      <ul className="grid gap-4 sm:grid-cols-2">
        {list.data?.map((c) => {
          const n = unread[c.id] ?? 0;
          return (
            <li key={c.id} className="relative rounded-sm border-2 border-border bg-card shadow-block hover:border-primary">
              <Link to="/comunidades/$communityId" params={{ communityId: c.id }} className="block p-4 pr-12">
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-semibold">{c.name}</h2>
                  {n > 0 && (
                    <span className="rounded-sm bg-destructive px-1.5 text-xs font-bold text-destructive-foreground">
                      {n > 99 ? "99+" : n} {n === 1 ? "nova" : "novas"}
                    </span>
                  )}
                </div>
                <p className="text-xs font-semibold uppercase tracking-wide text-secondary-foreground">Só sobre: {c.topic}</p>
                {c.description && <p className="mt-2 text-sm text-muted-foreground">{c.description}</p>}
              </Link>
              {me && (c.created_by === me.id || canModerate(me.role)) && (
                <button
                  aria-label={`Excluir comunidade ${c.name}`}
                  className="absolute right-3 top-3 text-muted-foreground hover:text-destructive"
                  onClick={() => {
                    if (window.confirm(`Excluir a comunidade "${c.name}" e todas as mensagens?`)) remove.mutate(c.id);
                  }}
                >
                  <Trash2 className="size-4" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
