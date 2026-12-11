import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { friendlyError } from "@/lib/errors";
import { confirmAction } from "@/components/confirm";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BellOff, ImagePlus, LogIn, LogOut, Mail, MessageSquare, Plus, Search, Trash2, Users, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CommunityImage } from "@/components/community-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ServerBadge, ServerFilterBar, ServerPicker } from "@/components/server-tag";
import { matchesServer, type ServerFilter, type ServerId } from "@/lib/servers";
import { supabase } from "@/integrations/supabase/client";
import { COMMUNITY_LIMITS, membersLabel, useDeclineInvite, useMembership, useMyCommunityIds, useMyInvites, useMutedCommunityIds } from "@/lib/communities";
import { uploadImage } from "@/lib/media";
import { useBlockedIds, useMe } from "@/lib/me";
import { canModerate } from "@/lib/permissions";
import { timeAgo } from "@/components/user-avatar";
import { cn } from "@/lib/utils";
import { useUnread } from "@/lib/unread";

export const Route = createFileRoute("/_authenticated/_app/comunidades/")({
  head: () => ({ meta: [
    { title: "Comunidades — MiauCraft" },
    { name: "description", content: "Encontre comunidades do MiauCraft e participe de conversas e chamadas de voz." },
    { property: "og:title", content: "Comunidades — MiauCraft" },
    { property: "og:description", content: "Encontre comunidades do MiauCraft e participe de conversas e chamadas de voz." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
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
  const muted = useMutedCommunityIds();
  const blocked = useBlockedIds();
  const joined = useMyCommunityIds() ?? [];
  const membership = useMembership();
  const invites = useMyInvites();
  const declineInvite = useDeclineInvite();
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
    queryKey: ["communities", "latest", blocked],
    queryFn: async () => {
      let query = supabase.from("communities")
        .select("*, community_members(count), messages(id, content, image_url, sticker_id, author_id, created_at, author:profiles!messages_author_id_fkey(display_name))")
        .eq("messages.deleted", false)
        .order("created_at", { referencedTable: "messages", ascending: false })
        .limit(1, { referencedTable: "messages" })
        .order("created_at")
        .limit(200);
      if (blocked.length) query = query.not("messages.author_id", "in", `(${blocked.join(",")})`);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    const channel = supabase.channel("community-list-activity")
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => {
        qc.invalidateQueries({ queryKey: ["communities"] });
        qc.invalidateQueries({ queryKey: ["unread"] });
      }).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [qc]);

  const shown = (list.data ?? []).filter(
    (c) => matchesServer(c.server, filter) && (!term || `${c.name} ${c.topic} ${c.description ?? ""}`.toLowerCase().includes(term)),
  ).sort((a, b) => Number((unread[b.id] ?? 0) > 0) - Number((unread[a.id] ?? 0) > 0)
    || Date.parse(b.messages[0]?.created_at ?? b.created_at) - Date.parse(a.messages[0]?.created_at ?? a.created_at));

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
    onError: (e) => toast.error(friendlyError(e)),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("communities").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["communities"] }),
    onError: (e) => toast.error(friendlyError(e)),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="title-marker text-3xl font-bold">Comunidades</h1>
        <Button variant={open ? "outline" : "default"} onClick={() => setOpen((o) => !o)}>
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
      {(invites.data?.length ?? 0) > 0 && (
        <section aria-label="Convites" className="space-y-2 rounded-sm border border-primary bg-card p-4 shadow-block">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Mail className="size-5 text-primary" /> Convites
          </h2>
          <ul className="space-y-2">
            {invites.data?.map((i) => (
              <li key={i.community_id} className="flex flex-wrap items-center gap-3">
                <CommunityImage path={i.community?.image_url ?? null} name={i.community?.name ?? ""} className="size-10" />
                <p className="min-w-0 flex-1 text-sm">
                  <span className="font-bold">{i.inviter?.display_name ?? "Alguém"}</span> convidou você para{" "}
                  <Link to="/comunidades/$communityId" params={{ communityId: i.community_id }} className="font-bold text-primary hover:underline">
                    {i.community?.name ?? "uma comunidade"}
                  </Link>
                </p>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={declineInvite.isPending} onClick={() => declineInvite.mutate(i.community_id)}>
                    Recusar
                  </Button>
                  <Button size="sm" disabled={membership.isPending} onClick={() => membership.mutate({ communityId: i.community_id, join: true })}>
                    <LogIn /> Aceitar
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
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
      {list.isLoading && <p className="text-muted-foreground">Carregando comunidades…</p>}
      {list.isError && <p className="text-destructive">Não foi possível carregar as comunidades.</p>}
      <ul className="grid gap-4 sm:grid-cols-2">
        {shown.map((c) => {
          const n = unread[c.id] ?? 0;
          const isMember = joined.includes(c.id);
          const latest = c.messages[0];
          return (
            <li key={c.id} className={cn("relative flex flex-col rounded-sm border bg-card shadow-block transition-colors hover:border-primary", n > 0 ? "border-primary" : "border-border")}>
              {isMember && <span className="px-4 pt-3 text-xs font-semibold text-primary">Você participa</span>}
              <Link to="/comunidades/$communityId" params={{ communityId: c.id }} className="flex flex-1 gap-3 p-4 pr-12">
                <CommunityImage path={c.image_url} name={c.name} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="break-words text-xl font-semibold">{c.name}</h2>
                    <ServerBadge server={c.server} />
                    {muted.includes(c.id) && (
                      <span className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                        <BellOff className="size-3.5" /> Silenciada
                      </span>
                    )}
                    {n > 0 && (
                      <span className="rounded-sm bg-destructive px-1.5 text-xs font-bold text-destructive-foreground">
                        {n > 99 ? "99+" : n} {n === 1 ? "nova" : "novas"}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-secondary-foreground">Assunto: {c.topic}</p>
                  {c.description && <p className="mt-2 line-clamp-2 break-words text-sm text-muted-foreground">{c.description}</p>}
                </div>
              </Link>
              <Link to="/comunidades/$communityId" params={{ communityId: c.id }} aria-label={`Última conversa em ${c.name}`} className="mx-4 mb-3 flex min-w-0 items-center gap-2 border-t border-border pt-3 text-sm hover:text-primary">
                <MessageSquare className="size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className={cn("truncate", n > 0 ? "font-semibold text-foreground" : "text-muted-foreground")}>
                    {latest ? <><span className="font-semibold">{latest.author_id === me?.id ? "Você" : latest.author?.display_name ?? "Jogador"}: </span>{latest.content || (latest.image_url ? "Imagem" : latest.sticker_id ? "Sticker" : "Enquete")}</> : "Nenhuma conversa ainda"}
                  </p>
                  {latest && <p className="mt-0.5 text-xs text-muted-foreground">{timeAgo(latest.created_at)}</p>}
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
                    void confirmAction(`Excluir a comunidade "${c.name}" e todas as mensagens?`).then((ok) => { if (ok) remove.mutate(c.id); });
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
