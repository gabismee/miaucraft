import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ImagePlus, LogIn, LogOut, Plus, Search, Trash2, Users, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { CommunityImage } from "@/components/community-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ServerBadge, ServerFilterBar, ServerPicker } from "@/components/server-tag";
import { matchesServer, type ServerFilter, type ServerId } from "@/lib/servers";
import { supabase } from "@/integrations/supabase/client";
import { COMMUNITY_LIMITS, membersLabel, useMembership, useMyCommunityIds } from "@/lib/communities";
import { uploadImage } from "@/lib/media";
import { useMe } from "@/lib/me";
import { canModerate } from "@/lib/permissions";
import { useUnread } from "@/lib/unread";

export const Route = createFileRoute("/_authenticated/_app/comunidades/")({
  head: () => ({ meta: [{ title: "Comunidades — MiauCraft" }] }),
  component: Communities,
});

const counter = (value: string, max: number) => (
  <p className="mt-1 text-right text-xs font-semibold text-muted-foreground tabular-nums">
    {value.length}/{max}
  </p>
);

function Communities() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const unread = useUnread();
  const joined = useMyCommunityIds() ?? [];
  const membership = useMembership();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [topic, setTopic] = useState("");
  const [description, setDescription] = useState("");
  const [rules, setRules] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [server, setServer] = useState<ServerId>("ambos");
  const [filter, setFilter] = useState<ServerFilter>("todos");
  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();

  const list = useQuery({
    queryKey: ["communities"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("communities")
        .select("*, community_members(count)")
        .order("created_at")
        .limit(200);
      if (error) throw error;
      return data;
    },
  });

  const shown = (list.data ?? []).filter(
    (c) => matchesServer(c.server, filter) && (!term || `${c.name} ${c.topic} ${c.description ?? ""}`.toLowerCase().includes(term)),
  );

  const create = useMutation({
    mutationFn: async () => {
      if (!me) return;
      if (name.trim().length < 2 || topic.trim().length < 2) throw new Error("Informe o nome e o assunto da comunidade.");
      const image_url = file ? await uploadImage(me.id, file) : null;
      const { error } = await supabase.from("communities").insert({
        created_by: me.id,
        name: name.trim(),
        topic: topic.trim(),
        description: description.trim(),
        rules: rules.trim().slice(0, COMMUNITY_LIMITS.rules),
        image_url,
        server,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setName("");
      setTopic("");
      setDescription("");
      setRules("");
      setFile(null);
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["communities"] });
      qc.invalidateQueries({ queryKey: ["my-communities"] });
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="title-marker text-3xl font-bold">Comunidades</h1>
        <Button variant={open ? "outline" : "gold"} onClick={() => setOpen((o) => !o)}>
          {open ? "Cancelar" : (<><Plus /> Criar comunidade</>)}
        </Button>
      </div>
      {open && (
        <form
          className="space-y-3 rounded-sm border border-border bg-card p-4 shadow-block"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
        >
          <div>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nome (ex.: Redstone)"
              aria-label="Nome da comunidade"
              maxLength={COMMUNITY_LIMITS.name}
            />
            {counter(name, COMMUNITY_LIMITS.name)}
          </div>
          <div>
            <Input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Assunto da comunidade (ex.: Redstone)"
              aria-label="Assunto da comunidade"
              maxLength={COMMUNITY_LIMITS.topic}
            />
            {counter(topic, COMMUNITY_LIMITS.topic)}
          </div>
          <div>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descrição"
              aria-label="Descrição da comunidade"
              maxLength={COMMUNITY_LIMITS.description}
              rows={2}
            />
            {counter(description, COMMUNITY_LIMITS.description)}
          </div>
          <div>
            <Textarea
              value={rules}
              onChange={(e) => setRules(e.target.value)}
              placeholder="Regras da comunidade"
              aria-label="Regras da comunidade"
              maxLength={COMMUNITY_LIMITS.rules}
              rows={4}
            />
            {counter(rules, COMMUNITY_LIMITS.rules)}
          </div>
          <ServerPicker value={server} onChange={setServer} />
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-full border border-input px-3 py-1.5 text-sm font-semibold hover:bg-muted">
              <ImagePlus className="size-4" /> Imagem da comunidade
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
              {create.isPending ? "Criando…" : "Criar"}
            </Button>
          </div>
        </form>
      )}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Pesquisar comunidades"
          aria-label="Pesquisar comunidades"
          className="pl-9"
          maxLength={60}
        />
      </div>
      <ServerFilterBar value={filter} onChange={setFilter} />
      {list.data && shown.length === 0 && (
        <p className="rounded-sm border border-border bg-card/60 p-8 text-center text-muted-foreground">
          {term ? "Nenhuma comunidade encontrada." : "Nenhuma comunidade por aqui ainda."}
        </p>
      )}
      <ul className="grid gap-4 sm:grid-cols-2">
        {shown.map((c) => {
          const n = unread[c.id] ?? 0;
          const isMember = joined.includes(c.id);
          return (
            <li key={c.id} className="relative flex flex-col rounded-sm border border-border bg-card shadow-block hover:border-primary">
              <Link to="/comunidades/$communityId" params={{ communityId: c.id }} className="flex flex-1 gap-3 p-4 pr-12">
                <CommunityImage path={c.image_url} name={c.name} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="break-words text-xl font-semibold">{c.name}</h2>
                    <ServerBadge server={c.server} />
                    {n > 0 && (
                      <span className="rounded-sm bg-destructive px-1.5 text-xs font-bold text-destructive-foreground">
                        {n > 99 ? "99+" : n} {n === 1 ? "nova" : "novas"}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-secondary-foreground">Assunto: {c.topic}</p>
                  {c.description && <p className="mt-2 text-sm text-muted-foreground">{c.description}</p>}
                </div>
              </Link>
              <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-2">
                <span className="flex items-center gap-1.5 text-sm font-bold text-muted-foreground">
                  <Users className="size-4" /> {membersLabel(c.community_members[0]?.count ?? 0)}
                </span>
                <Button
                  size="sm"
                  variant={isMember ? "outline" : "default"}
                  disabled={membership.isPending}
                  onClick={() => membership.mutate({ communityId: c.id, join: !isMember })}
                >
                  {isMember ? (<><LogOut /> Sair</>) : (<><LogIn /> Entrar</>)}
                </Button>
              </div>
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
