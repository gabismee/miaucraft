import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Ban, Flag, MoreVertical, Pencil, Send, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { timeAgo, UserAvatar } from "@/components/user-avatar";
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
  const bottom = useRef<HTMLDivElement>(null);
  const key = ["messages", communityId];

  const community = useQuery({
    queryKey: ["community", communityId],
    queryFn: async () => {
      const { data, error } = await supabase.from("communities").select("*").eq("id", communityId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const messages = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("id, content, deleted, edited_at, created_at, author_id, author:profiles(id, display_name, avatar_url)")
        .eq("community_id", communityId)
        .order("created_at", { ascending: false })
        .limit(150);
      if (error) throw error;
      return data.reverse();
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
      if (!me || !text.trim()) return;
      const { error } = await supabase
        .from("messages")
        .insert({ community_id: communityId, author_id: me.id, content: text.trim().slice(0, 2000) });
      if (error) throw error;
    },
    onSuccess: () => {
      setText("");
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

  return (
    <div className="flex h-[calc(100dvh-9.5rem)] flex-col rounded-sm border border-border bg-card shadow-block">
      <div className="flex items-center gap-3 border-b border-border p-3">
        <Link to="/comunidades" aria-label="Voltar às comunidades" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-5" />
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold">{community.data?.name ?? "Comunidade"}</h1>
          {community.data && (
            <p className="truncate text-xs font-semibold uppercase tracking-wide text-secondary-foreground">
              Aqui só se fala de: {community.data.topic}
            </p>
          )}
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {messages.isLoading && <p className="text-muted-foreground">Carregando…</p>}
        {!messages.isLoading && visible.length === 0 && (
          <p className="py-10 text-center text-muted-foreground">Nenhuma mensagem ainda. Comece a conversa!</p>
        )}
        {visible.map((m) => {
          const mine = m.author_id === me?.id;
          const staff = !!me && canModerate(me.role);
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
                  <p className="whitespace-pre-wrap break-words text-sm">{m.content}</p>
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

      <form
        className="flex gap-2 border-t border-border p-3"
        onSubmit={(e) => {
          e.preventDefault();
          send.mutate();
        }}
      >
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={community.data ? `Mensagem sobre ${community.data.topic.toLowerCase()}…` : "Mensagem…"}
          maxLength={2000}
        />
        <Button type="submit" disabled={send.isPending || !text.trim()} aria-label="Enviar mensagem">
          <Send />
        </Button>
      </form>
    </div>
  );
}
