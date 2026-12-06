import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Ban, Flag, ImagePlus, LogIn, LogOut, MoreVertical, Pencil, Pin, PinOff, ScrollText, Send, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { CommunityImage } from "@/components/community-image";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { StoredImage, timeAgo, UserAvatar } from "@/components/user-avatar";
import { membersLabel, useMembership, useMyCommunityIds } from "@/lib/communities";
import { uploadImage } from "@/lib/media";
import { supabase } from "@/integrations/supabase/client";
import { useBlockedIds, useMe } from "@/lib/me";
import { canModerate } from "@/lib/permissions";

export const Route = createFileRoute("/_authenticated/_app/comunidades/$communityId")({
  head: () => ({ meta: [{ title: "Chat — SmiauP" }] }),
  component: Chat,
});

function Chat() {
  const { communityId } = Route.useParams();
  const { data: me } = useMe();
  const qc = useQueryClient();
  const blocked = useBlockedIds();
  const [text, setText] = useState("");
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [rulesDraft, setRulesDraft] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const key = ["messages", communityId];

  const community = useQuery({
    queryKey: ["community", communityId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("communities")
        .select("*, community_members(count)")
        .eq("id", communityId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const messages = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("id, content, image_url, pinned, deleted, edited_at, created_at, author_id, author:profiles(id, display_name, avatar_url)")
        .eq("community_id", communityId)
        .order("created_at", { ascending: false })
        .limit(150);
      if (error) throw error;
      return data.reverse();
    },
  });

  const pinned = useQuery({
    queryKey: ["messages", communityId, "pinned"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("id, content, image_url, author:profiles(display_name)")
        .eq("community_id", communityId)
        .eq("pinned", true)
        .eq("deleted", false)
        .order("created_at")
        .limit(20);
      if (error) throw error;
      return data;
    },
  });

  // Live updates: new, edited and deleted messages of this community only.
  useEffect(() => {
    const refresh = () => qc.invalidateQueries({ queryKey: ["messages", communityId] });
    const filter = `community_id=eq.${communityId}`;
    const channel = supabase
      .channel(`chat-${communityId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter }, refresh)
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [communityId, qc]);

  // Seeing the chat marks it as read.
  const count = messages.data?.length ?? 0;
  const lastId = messages.data?.[count - 1]?.id;
  useEffect(() => {
    if (!me || !messages.data) return;
    bottom.current?.scrollIntoView({ block: "end" });
    supabase
      .from("community_reads")
      .upsert({ user_id: me.id, community_id: communityId, last_read_at: new Date().toISOString() })
      .then(() => qc.invalidateQueries({ queryKey: ["unread"] }));
  }, [me, communityId, lastId, qc, messages.data]);

  const onError = (e: Error) => toast.error(e.message);
  const refresh = () => qc.invalidateQueries({ queryKey: key });

  const send = useMutation({
    mutationFn: async () => {
      if (!me || (!text.trim() && !file)) return;
      const image_url = file ? await uploadImage(me.id, file) : null;
      const { error } = await supabase.from("messages").insert({
        community_id: communityId,
        author_id: me.id,
        content: text.trim().slice(0, 2000),
        image_url,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setText("");
      setFile(null);
      refresh();
    },
    onError,
  });

  const edit = useMutation({
    mutationFn: async () => {
      if (!editing) return;
      const { error } = await supabase.rpc("edit_message", { _id: editing.id, _content: editing.text });
      if (error) throw error;
    },
    onSuccess: () => {
      setEditing(null);
      refresh();
    },
    onError,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("delete_message", { _id: id });
      if (error) throw error;
    },
    onSuccess: refresh,
    onError,
  });

  const pin = useMutation({
    mutationFn: async (v: { id: string; pinned: boolean }) => {
      const { error } = await supabase.rpc("set_message_pinned", { _id: v.id, _pinned: v.pinned });
      if (error) throw error;
    },
    onSuccess: refresh,
    onError,
  });

  const saveRules = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("set_community_rules", { _id: communityId, _rules: rulesDraft ?? "" });
      if (error) throw error;
    },
    onSuccess: () => {
      setRulesDraft(null);
      qc.invalidateQueries({ queryKey: ["community", communityId] });
      toast.success("Regras salvas.");
    },
    onError,
  });

  const report = useMutation({
    mutationFn: async (id: string) => {
      if (!me) return;
      const reason = window.prompt("Por que você está denunciando esta mensagem?");
      if (reason === null) return;
      const { error } = await supabase
        .from("message_reports")
        .insert({ message_id: id, reporter_id: me.id, reason: reason.trim().slice(0, 500) });
      if (error) throw error;
      toast.success("Denúncia enviada para a moderação.");
    },
    onError,
  });

  const block = useMutation({
    mutationFn: async (userId: string) => {
      if (!me) return;
      const { error } = await supabase.from("user_blocks").insert({ blocker_id: me.id, blocked_id: userId });
      if (error) throw error;
      toast.success("Usuário bloqueado. Você não verá mais as mensagens dele.");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["blocks"] });
      qc.invalidateQueries({ queryKey: ["blocks-detail"] });
    },
    onError,
  });

  const visible = messages.data?.filter((m) => !blocked.includes(m.author_id)) ?? [];
  const staff = !!me && canModerate(me.role);
  const canEditRules = staff || (!!me && community.data?.created_by === me.id);
  const rules = community.data?.rules ?? "";
  const joined = useMyCommunityIds();
  const isMember = !!joined?.includes(communityId);
  const membership = useMembership();

  return (
    <div className="flex h-[calc(100dvh-9.5rem)] flex-col overflow-hidden rounded-sm border-2 border-border bg-card shadow-block">
      <div className="flex items-center gap-3 border-b-2 border-border p-3">
        <Link to="/comunidades" aria-label="Voltar às comunidades" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-5" />
        </Link>
        {community.data && (
          <CommunityImage path={community.data.image_url} name={community.data.name} className="size-10" />
        )}
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold">{community.data?.name ?? "Comunidade"}</h1>
          {community.data && (
            <p className="truncate text-xs font-semibold text-secondary-foreground">
              {membersLabel(community.data.community_members[0]?.count ?? 0)} · só sobre {community.data.topic}
            </p>
          )}
        </div>
        <div className="ml-auto flex shrink-0 gap-2">
          <Button variant="outline" size="sm" onClick={() => setRulesOpen((o) => !o)}>
            <ScrollText /> <span className="hidden sm:inline">Regras</span>
          </Button>
          {joined && (
            <Button
              size="sm"
              variant={isMember ? "outline" : "default"}
              disabled={membership.isPending}
              onClick={() => membership.mutate({ communityId, join: !isMember })}
            >
              {isMember ? (<><LogOut /> Sair</>) : (<><LogIn /> Entrar</>)}
            </Button>
          )}
        </div>
      </div>

      {rulesOpen && (
        <div className="space-y-2 border-b-2 border-border bg-secondary/50 p-3 text-sm">
          {rulesDraft !== null ? (
            <>
              <Textarea
                value={rulesDraft}
                onChange={(e) => setRulesDraft(e.target.value)}
                rows={4}
                maxLength={2000}
                placeholder="Escreva as regras desta comunidade…"
                className="bg-card"
              />
              <div className="flex gap-2">
                <Button size="sm" disabled={saveRules.isPending} onClick={() => saveRules.mutate()}>
                  Salvar regras
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setRulesDraft(null)}>
                  Cancelar
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="whitespace-pre-wrap break-words">
                {rules || "Esta comunidade ainda não tem regras escritas."}
              </p>
              {canEditRules && (
                <Button size="sm" variant="outline" onClick={() => setRulesDraft(rules)}>
                  <Pencil /> Editar regras
                </Button>
              )}
            </>
          )}
        </div>
      )}

      {(pinned.data?.length ?? 0) > 0 && (
        <ul className="max-h-32 space-y-1 overflow-y-auto border-b-2 border-border bg-accent/60 p-2 text-sm">
          {pinned.data?.map((p) => (
            <li key={p.id} className="flex items-start gap-2">
              <Pin className="mt-0.5 size-4 shrink-0 text-primary" />
              <p className="min-w-0 flex-1 break-words">
                <span className="font-bold">{p.author?.display_name ?? "Jogador"}: </span>
                {p.content || (p.image_url ? "📷 imagem" : "")}
              </p>
              {staff && (
                <button aria-label="Desafixar mensagem" onClick={() => pin.mutate({ id: p.id, pinned: false })}>
                  <PinOff className="size-4 text-muted-foreground hover:text-destructive" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {messages.isLoading && <p className="text-muted-foreground">Carregando…</p>}
        {!messages.isLoading && visible.length === 0 && (
          <p className="py-10 text-center text-muted-foreground">Nenhuma mensagem ainda. Comece a conversa!</p>
        )}
        {visible.map((m) => {
          const mine = m.author_id === me?.id;
          const authorName = m.author?.display_name ?? "Jogador";
          return (
            <div key={m.id} className="group flex gap-2">
              <UserAvatar name={authorName} path={m.author?.avatar_url ?? null} className="size-8" />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">
                  <span className={mine ? "font-semibold text-primary" : "font-semibold text-foreground"}>{authorName}</span>{" "}
                  · {timeAgo(m.created_at)}
                  {m.edited_at && !m.deleted ? " · editada" : ""}
                </p>
                {m.deleted ? (
                  <p className="text-sm italic text-muted-foreground">Mensagem excluída</p>
                ) : editing?.id === m.id ? (
                  <form
                    className="mt-1 flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      edit.mutate();
                    }}
                  >
                    <Input
                      autoFocus
                      value={editing.text}
                      maxLength={2000}
                      onChange={(e) => setEditing({ id: m.id, text: e.target.value })}
                    />
                    <Button type="submit" size="sm" disabled={edit.isPending}>
                      Salvar
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>
                      Cancelar
                    </Button>
                  </form>
                ) : (
                  <>
                    {m.content && <p className="whitespace-pre-wrap break-words text-sm">{m.content}</p>}
                    {m.image_url && (
                      <div className="mt-1">
                        <StoredImage path={m.image_url} alt={`Imagem enviada por ${authorName}`} small />
                      </div>
                    )}
                  </>
                )}
              </div>
              {!m.deleted && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button aria-label="Opções da mensagem" className="self-start text-muted-foreground hover:text-foreground">
                      <MoreVertical className="size-4" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {mine && (
                      <DropdownMenuItem onSelect={() => setEditing({ id: m.id, text: m.content })}>
                        <Pencil /> Editar
                      </DropdownMenuItem>
                    )}
                    {staff && (
                      <DropdownMenuItem onSelect={() => pin.mutate({ id: m.id, pinned: !m.pinned })}>
                        {m.pinned ? <PinOff /> : <Pin />} {m.pinned ? "Desafixar" : "Fixar"}
                      </DropdownMenuItem>
                    )}
                    {(mine || staff) && (
                      <DropdownMenuItem onSelect={() => remove.mutate(m.id)}>
                        <Trash2 /> Excluir
                      </DropdownMenuItem>
                    )}
                    {!mine && (
                      <>
                        <DropdownMenuItem onSelect={() => report.mutate(m.id)}>
                          <Flag /> Denunciar
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => block.mutate(m.author_id)}>
                          <Ban /> Bloquear usuário
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          );
        })}
        <div ref={bottom} />
      </div>

      {joined && !isMember ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border p-3">
          <p className="text-sm text-muted-foreground">Entre na comunidade para conversar e receber avisos de mensagens novas.</p>
          <Button disabled={membership.isPending} onClick={() => membership.mutate({ communityId, join: true })}>
            <LogIn /> Entrar na comunidade
          </Button>
        </div>
      ) : (
        <>
      {file && (
        <p className="flex items-center gap-2 border-t border-border px-3 pt-2 text-xs text-muted-foreground">
          Imagem: {file.name}
          <button type="button" onClick={() => setFile(null)} aria-label="Remover imagem">
            <X className="size-3" />
          </button>
        </p>
      )}
      <form
        className="flex items-center gap-2 border-t border-border p-3"
        onSubmit={(e) => {
          e.preventDefault();
          send.mutate();
        }}
      >
        <label
          aria-label="Enviar imagem"
          className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-input hover:bg-muted"
        >
          <ImagePlus className="size-4" />
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              e.target.value = "";
            }}
          />
        </label>
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={community.data ? `Mensagem sobre ${community.data.topic.toLowerCase()}…` : "Mensagem…"}
          maxLength={2000}
        />
        <Button type="submit" disabled={send.isPending || (!text.trim() && !file)} aria-label="Enviar mensagem">
          <Send />
        </Button>
      </form>
        </>
      )}
    </div>
  );
}
