import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loading } from "@/components/loading";
import { friendlyError } from "@/lib/errors";
import { confirmAction } from "@/components/confirm";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Headset, ShieldAlert, Trash2, UserPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AttachmentLink } from "@/components/attachment-link";
import { SupportConversation } from "@/components/support-conversation";
import { PasswordRecoveryAdmin } from "@/components/password-recovery-admin";
import { MedalAdmin } from "@/components/medal-admin";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { timeAgo, UserAvatar } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { ticketLabel, supportSenderLabel, matchesSupportTicket, type SupportView } from "@/lib/support";
import { removeMember } from "@/lib/admin.functions";
import { useAdminInbox } from "@/lib/admin-inbox";
import { dayStart, LOG_GROUPS, logText } from "@/lib/admin-log";
import { useMe } from "@/lib/me";
import { canManageMembers, canModerate, ROLE_LABEL, topRole, type Role } from "@/lib/permissions";

export const Route = createFileRoute("/_authenticated/_app/admin")({
  head: () => ({ meta: [
    { title: "Administração — MiauCraft" },
    { name: "description", content: "Gerencie pedidos de entrada, membros e ações da administração do MiauCraft." },
    { property: "og:title", content: "Administração — MiauCraft" },
    { property: "og:description", content: "Gerencie pedidos de entrada, membros e ações da administração do MiauCraft." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Admin,
});

const onError = (e: Error) => toast.error(friendlyError(e));
const STATUS_LABEL: Record<string, string> = {
  pending: "Aguardando",
  approved: "Aprovado",
  rejected: "Recusado",
  banned: "Banido",
};

function Admin() {
  const { data: me } = useMe();
  const inbox = useAdminInbox();
  const [tab, setTab] = useState<string | null>(null);
  const [pendingMembers, setPendingMembers] = useState(false);
  if (!me) return null;
  if (!canModerate(me.role)) {
    return <p className="text-muted-foreground">Esta área é só para a administração.</p>;
  }
  const admin = canManageMembers(me.role);
  return (
    <div className="space-y-5">
      <h1 className="title-marker text-3xl font-bold">Administração</h1>
      <div className={admin ? "grid gap-2 sm:grid-cols-3" : "grid gap-2 sm:grid-cols-2"}>
        {[
          ...(admin ? [{ id: "membros", label: "Pedidos de entrada", count: inbox.data?.members, icon: UserPlus, color: "text-gold" }] : []),
          { id: "denuncias", label: "Denúncias pendentes", count: inbox.data?.reports, icon: ShieldAlert, color: "text-destructive" },
          { id: "suporte", label: "Suporte em aberto", count: inbox.data?.tickets, icon: Headset, color: "text-creative" },
        ].map((item) => <Button key={item.id} variant="outline" className="h-auto justify-start gap-3 whitespace-normal px-4 py-4 text-left" onClick={() => { setTab(item.id); if (item.id === "membros") setPendingMembers(true); }}>
          <item.icon className={`size-5 shrink-0 ${item.color}`} />
          <span className="min-w-0 flex-1 text-sm">{item.label}</span>
          <span className={`text-2xl font-bold tabular-nums ${item.color}`}>{item.count ?? "—"}</span>
        </Button>)}
      </div>
      {inbox.isError && <p className="text-sm text-destructive">Não foi possível atualizar as pendências.</p>}
      <Tabs value={tab ?? (admin ? "membros" : "denuncias")} onValueChange={setTab}>
        <TabsList className="h-auto flex-wrap">
          {admin && <TabsTrigger value="membros">Membros</TabsTrigger>}
          {admin && <TabsTrigger value="senhas">Recuperação de senha</TabsTrigger>}
          {admin && <TabsTrigger value="medalhas">Medalhas</TabsTrigger>}
          <TabsTrigger value="denuncias">Denúncias</TabsTrigger>
          <TabsTrigger value="suporte">Suporte</TabsTrigger>
          <TabsTrigger value="log">Log</TabsTrigger>
        </TabsList>
        {admin && (
          <TabsContent value="membros">
            <Members myId={me.id} pendingOnly={pendingMembers} onPendingChange={setPendingMembers} />
          </TabsContent>
        )}
        <TabsContent value="denuncias">
          <Reports />
        </TabsContent>
        {admin && <TabsContent value="senhas"><PasswordRecoveryAdmin /></TabsContent>}
        {admin && <TabsContent value="medalhas"><MedalAdmin /></TabsContent>}
        <TabsContent value="suporte">
          <Tickets />
        </TabsContent>
        <TabsContent value="log">
          <AdminLog />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function AdminLog() {
  const [actor, setActor] = useState("");
  const [group, setGroup] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const filtered = !!(actor || group || from || to);

  // Everyone who appears in the log as the one who acted, for the "Feito por" list.
  const actors = useQuery({
    queryKey: ["admin-log-actors"],
    queryFn: async () => {
      const { data, error } = await supabase.from("admin_log").select("actor_name").order("created_at", { ascending: false }).limit(1000);
      if (error) throw error;
      return [...new Set(data.map((r) => r.actor_name).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
    },
  });

  const log = useQuery({
    queryKey: ["admin-log", actor, group, from, to],
    queryFn: async () => {
      let query = supabase.from("admin_log").select("id, actor_name, action, target, detail, created_at");
      if (actor) query = query.eq("actor_name", actor);
      const prefixes = LOG_GROUPS.find((g) => g.id === group)?.prefixes;
      if (prefixes) query = query.or(prefixes.map((p) => `action.like.${p}%`).join(","));
      const start = dayStart(from);
      const end = dayStart(to, 1);
      if (start) query = query.gte("created_at", start);
      if (end) query = query.lt("created_at", end);
      const { data, error } = await query.order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      return data;
    },
  });

  return (
    <ul className="space-y-2">
      <li className="grid gap-2 rounded-sm border border-border bg-card p-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto_auto] items-end">
        <label className="space-y-1 text-xs font-semibold text-muted-foreground">
          Feito por
          <select className="field" value={actor} onChange={(e) => setActor(e.target.value)}>
            <option value="">Qualquer pessoa</option>
            {actors.data?.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs font-semibold text-muted-foreground">
          Ação
          <select className="field" value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="">Todas as ações</option>
            {LOG_GROUPS.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs font-semibold text-muted-foreground">
          De
          <input type="date" className="field" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="space-y-1 text-xs font-semibold text-muted-foreground">
          Até
          <input type="date" className="field" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        </label>
        <Button
          size="sm"
          variant="outline"
          disabled={!filtered}
          onClick={() => {
            setActor("");
            setGroup("");
            setFrom("");
            setTo("");
          }}
        >
          Limpar
        </Button>
      </li>
      <li className="pb-1 text-sm text-muted-foreground">
        {filtered ? "Até 200 ações que combinam com o filtro" : "As últimas 200 ações da administração"}, das mais novas para as mais antigas.
      </li>
      {log.isLoading && <li><Loading /></li>}
      {log.isError && <li className="text-destructive">Não foi possível carregar o log.</li>}
      {log.data?.length === 0 && (
        <li className="py-8 text-center text-muted-foreground">{filtered ? "Nenhuma ação combina com o filtro." : "Nenhuma ação registrada ainda."}</li>
      )}
      {log.data?.map((entry) => {
        const { text, quote } = logText(entry);
        return (
          <li key={entry.id} className="rounded-sm border border-border bg-card p-3 text-sm">
            <p>
              <strong>{entry.actor_name || "Alguém"}</strong> {text}
            </p>
            {quote && <p className="mt-1 truncate text-muted-foreground">“{quote}”</p>}
            <p className="mt-1 text-xs text-muted-foreground" title={new Date(entry.created_at).toLocaleString("pt-BR")}>
              {new Date(entry.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · {timeAgo(entry.created_at)}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

function Members({ myId, pendingOnly, onPendingChange }: { myId: string; pendingOnly: boolean; onPendingChange: (value: boolean) => void }) {
  const qc = useQueryClient();
  const removeFn = useServerFn(removeMember);

  const members = useQuery({
    queryKey: ["admin-members"],
    queryFn: async () => {
      const [profiles, roles] = await Promise.all([
        supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(1000),
        supabase.from("user_roles").select("user_id, role").limit(1000),
      ]);
      if (profiles.error) throw profiles.error;
      return profiles.data.map((p) => ({
        ...p,
        role: topRole((roles.data ?? []).filter((r) => r.user_id === p.id).map((r) => r.role)),
      }));
    },
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin-members"] });
    qc.invalidateQueries({ queryKey: ["admin-inbox"] });
  };

  const setStatus = useMutation({
    mutationFn: async (v: { id: string; status: string }) => {
      const { error } = await supabase.rpc("admin_set_member_status", { _user: v.id, _status: v.status });
      if (error) throw error;
    },
    onSuccess: refresh,
    onError,
  });

  const setRole = useMutation({
    mutationFn: async (v: { id: string; role: Role }) => {
      const { error } = await supabase.rpc("admin_set_role", { _user: v.id, _role: v.role });
      if (error) throw error;
    },
    onSuccess: refresh,
    onError,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      await removeFn({ data: { userId: id } });
    },
    onSuccess: () => {
      toast.success("Membro removido.");
      refresh();
    },
    onError,
  });

  const [search, setSearch] = useState("");
  const wanted = search.trim().toLowerCase();
  const sorted = [...(members.data ?? [])]
    .filter((m) => !pendingOnly || m.status === "pending")
    .filter((m) => !wanted || m.display_name.toLowerCase().includes(wanted) || (m.minecraft_nick ?? "").toLowerCase().includes(wanted))
    .sort(
    (a, b) => Number(b.status === "pending") - Number(a.status === "pending"),
  );

  return (
    <ul className="space-y-2">
      <li className="flex flex-wrap gap-2 pb-2">
        <Button size="sm" variant={pendingOnly ? "outline" : "secondary"} aria-pressed={!pendingOnly} onClick={() => onPendingChange(false)}>Todos os membros</Button>
        <Button size="sm" variant={pendingOnly ? "secondary" : "outline"} aria-pressed={pendingOnly} onClick={() => onPendingChange(true)}>Pedidos de entrada</Button>
        <input
          type="search"
          className="field min-w-40 flex-1"
          placeholder="Procurar por nick…"
          aria-label="Procurar membro por nick"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </li>
      {members.data && sorted.length === 0 && <li className="py-8 text-center text-muted-foreground">{wanted ? "Ninguém com esse nick." : "Nenhum pedido de entrada pendente."}</li>}
      {sorted.some((m) => m.status === "pending") && (
        <li className="rounded-sm bg-accent p-3 text-sm font-semibold text-accent-foreground">
          Há pedidos de entrada esperando você aceitar ou recusar.
        </li>
      )}
      {members.isLoading && <li><Loading /></li>}
      {sorted.map((m) => (
        <li key={m.id} className="flex flex-wrap items-center gap-3 rounded-sm border border-border bg-card p-3">
          <UserAvatar name={m.display_name} path={m.avatar_url} frame={m.avatar_frame} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">
              {m.display_name} {m.id === myId && <span className="text-xs text-muted-foreground">(você)</span>}
            </p>
            <p className="text-xs text-muted-foreground">
              <span className={m.status === "pending" ? "font-semibold text-gold" : m.status === "banned" ? "font-semibold text-destructive" : ""}>
                {STATUS_LABEL[m.status] ?? m.status}
              </span>{" "}
              · Minecraft: <strong className="text-foreground">{m.minecraft_nick || "—"}</strong> · pediu{" "}
              {timeAgo(m.created_at)}
            </p>
          </div>
          {m.id !== myId && (
            <div className="flex flex-wrap items-center gap-2">
              {(m.status === "pending" || m.status === "rejected") && (
                <Button size="sm" onClick={() => setStatus.mutate({ id: m.id, status: "approved" })}>
                  Aceitar
                </Button>
              )}
              {m.status === "pending" && (
                <Button size="sm" variant="outline" onClick={() => void confirmAction(`Recusar o pedido de ${m.display_name}?`, "Você pode aceitar depois, se mudar de ideia.").then((ok) => { if (ok) setStatus.mutate({ id: m.id, status: "rejected" }); })}>
                  Recusar
                </Button>
              )}
              {m.status === "approved" && (
                <Button size="sm" variant="destructive" onClick={() => void confirmAction(`Banir ${m.display_name}?`, "A pessoa perde o acesso ao site até ser desbanida.").then((ok) => { if (ok) setStatus.mutate({ id: m.id, status: "banned" }); })}>
                  Banir
                </Button>
              )}
              {m.status === "banned" && (
                <Button size="sm" variant="outline" onClick={() => setStatus.mutate({ id: m.id, status: "approved" })}>
                  Desbanir
                </Button>
              )}
              <select
                aria-label={`Cargo de ${m.display_name}`}
                className="field w-auto"
                value={m.role}
                onChange={(e) => setRole.mutate({ id: m.id, role: e.target.value as Role })}
              >
                {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABEL[r]}
                  </option>
                ))}
              </select>
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Remover ${m.display_name}`}
                onClick={() => {
                  void confirmAction(`Remover ${m.display_name} para sempre?`, "Tudo o que a pessoa escreveu será apagado.").then((ok) => { if (ok) remove.mutate(m.id); });
                }}
              >
                <Trash2 />
              </Button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function Reports() {
  const qc = useQueryClient();
  const [pendingOnly, setPendingOnly] = useState(true);
  const reports = useQuery({
    queryKey: ["reports"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("message_reports")
        .select(
          "id, reason, status, created_at, reporter:profiles(display_name), message:messages(id, content, deleted, author:profiles!messages_author_id_fkey(display_name), community:communities(name))",
        )
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["reports"] });
    qc.invalidateQueries({ queryKey: ["admin-inbox"] });
  };

  const resolve = useMutation({
    mutationFn: async (v: { id: string; messageId?: string }) => {
      if (v.messageId) {
        const { error } = await supabase.rpc("delete_message", { _id: v.messageId });
        if (error) throw error;
      }
      const { error } = await supabase.from("message_reports").update({ status: "resolvida" }).eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError,
  });

  // Staff can clear a report from the list; the reported message itself is not touched.
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("message_reports").delete().eq("id", id);
      if (error) throw new Error("Não foi possível apagar a denúncia.");
    },
    onSuccess: () => {
      toast.success("Denúncia apagada.");
      refresh();
    },
    onError,
  });

  return (
    <ul className="space-y-2">
      <li className="flex gap-2 pb-2">
        <Button size="sm" variant={pendingOnly ? "secondary" : "outline"} aria-pressed={pendingOnly} onClick={() => setPendingOnly(true)}>Pendentes</Button>
        <Button size="sm" variant={!pendingOnly ? "secondary" : "outline"} aria-pressed={!pendingOnly} onClick={() => setPendingOnly(false)}>Todas</Button>
      </li>
      {reports.isLoading && <li><Loading /></li>}
      {reports.data?.filter((r) => !pendingOnly || r.status === "pendente").length === 0 && <li className="py-8 text-center text-muted-foreground">{pendingOnly ? "Nenhuma denúncia pendente." : "Nenhuma denúncia."}</li>}
      {reports.data?.filter((r) => !pendingOnly || r.status === "pendente").map((r) => (
        <li key={r.id} className="space-y-2 rounded-sm border border-border bg-card p-3">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              <span className={r.status === "pendente" ? "font-semibold text-gold" : ""}>
                {r.status === "pendente" ? "Pendente" : "Resolvida"}
              </span>{" "}
              · denunciada por {r.reporter?.display_name ?? "alguém"} {timeAgo(r.created_at)} em{" "}
              {r.message?.community?.name ?? "comunidade"}
            </p>
            <button
              aria-label="Apagar denúncia"
              className="shrink-0 text-muted-foreground hover:text-destructive"
              disabled={remove.isPending}
              onClick={() => {
                void confirmAction("Apagar esta denúncia da lista?").then((ok) => { if (ok) remove.mutate(r.id); });
              }}
            >
              <Trash2 className="size-4" />
            </button>
          </div>
          <blockquote className="rounded-sm bg-muted p-2 text-sm">
            <span className="font-semibold">{r.message?.author?.display_name ?? "Jogador"}: </span>
            {r.message?.deleted ? <em>mensagem excluída</em> : r.message?.content}
          </blockquote>
          {r.reason && <p className="text-sm">Motivo: {r.reason}</p>}
          {r.status === "pendente" && (
            <div className="flex flex-wrap gap-2">
              {r.message && !r.message.deleted && (
                <Button size="sm" variant="destructive" onClick={() => void confirmAction("Excluir a mensagem denunciada?").then((ok) => { if (ok && r.message) resolve.mutate({ id: r.id, messageId: r.message.id }); })}>
                  Excluir mensagem
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => resolve.mutate({ id: r.id })}>
                Marcar como resolvida
              </Button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function Tickets() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [view, setView] = useState<SupportView>("abertos");
  const [search, setSearch] = useState("");
  const tickets = useQuery({
    queryKey: ["all-tickets", me?.id, me?.role],
    enabled: !!me,
    refetchInterval: 10000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_support_tickets", { _mine: false });
      if (error) throw error;
      return data;
    },
  });

  const update = useMutation({
    mutationFn: async (v: { id: string; status: string }) => {
      const { error } = await supabase.rpc("manage_support_ticket", { _ticket: v.id, _status: v.status });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Pedido atualizado.");
      qc.invalidateQueries({ queryKey: ["all-tickets"] });
      qc.invalidateQueries({ queryKey: ["my-tickets"] });
      qc.invalidateQueries({ queryKey: ["admin-inbox"] });
    },
    onError,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("manage_support_ticket", { _ticket: id, _delete: true });
      if (error) throw new Error("Não foi possível apagar o pedido.");
    },
    onSuccess: () => {
      toast.success("Pedido apagado.");
      qc.invalidateQueries({ queryKey: ["all-tickets"] });
      qc.invalidateQueries({ queryKey: ["admin-inbox"] });
    },
    onError,
  });

  const visibleTickets = tickets.data?.filter((ticket) => matchesSupportTicket(ticket, view, search));

  return (
    <ul className="space-y-2">
      <li className="flex flex-wrap gap-2 pb-2">
        <Button size="sm" variant={view === "abertos" ? "secondary" : "outline"} aria-pressed={view === "abertos"} onClick={() => setView("abertos")}>Em aberto</Button>
        <Button size="sm" variant={view === "historico" ? "secondary" : "outline"} aria-pressed={view === "historico"} onClick={() => setView("historico")}>Histórico de atendimentos</Button>
        <Button size="sm" variant={view === "todos" ? "secondary" : "outline"} aria-pressed={view === "todos"} onClick={() => setView("todos")}>Todos</Button>
        <input type="search" className="field min-w-0 basis-full" aria-label="Buscar suporte" placeholder={me?.role === "admin" ? "Buscar por nome, título ou descrição…" : "Buscar por título ou descrição…"} value={search} onChange={(event) => setSearch(event.target.value)} />
      </li>
      {tickets.isLoading && <li><Loading /></li>}
      {tickets.isError && <li className="text-sm text-destructive">Não foi possível carregar os pedidos.</li>}
      {visibleTickets?.length === 0 && <li className="py-8 text-center text-muted-foreground">{search.trim() ? "Nenhum pedido encontrado." : view === "historico" ? "Nenhum atendimento resolvido." : view === "abertos" ? "Nenhum pedido em aberto." : "Nenhum pedido."}</li>}
      {visibleTickets?.map((t) => (
        <TicketRow key={t.id} ticket={t} onSave={(status) => update.mutate({ id: t.id, status })} saving={update.isPending}
          onDelete={() => remove.mutate(t.id)}
        />
      ))}
    </ul>
  );
}

function TicketRow({
  ticket,
  onSave,
  onDelete,
  saving,
}: {
  ticket: {
    id: string;
    title: string;
    description: string;
    kind: string;
    status: string;
    staff_response: string;
    attachment_url: string | null;
    attachment_name: string;
    created_at: string;
    author_name: string | null;
  };
  onSave: (status: string) => void;
  onDelete: () => void;
  saving: boolean;
}) {
  const { data: me } = useMe();
  const [status, setStatus] = useState(ticket.status);
  return (
    <li className="space-y-2 rounded-sm border border-border bg-card p-3">
      <p className="text-xs text-muted-foreground">
        <span className="font-semibold text-secondary-foreground">{ticketLabel(ticket.kind)}</span> ·{" "}
        <strong className="text-foreground">{supportSenderLabel(me?.role ?? "user", ticket.author_name)}</strong> · <time dateTime={ticket.created_at} title={new Date(ticket.created_at).toLocaleString("pt-BR")}>{new Date(ticket.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · {timeAgo(ticket.created_at)}</time>
      </p>
      <h3 className="font-sans text-base font-semibold">{ticket.title}</h3>
      {ticket.description && <p className="whitespace-pre-wrap break-words text-sm">{ticket.description}</p>}
      {ticket.attachment_url && <AttachmentLink path={ticket.attachment_url} name={ticket.attachment_name} />}
      <SupportConversation ticketId={ticket.id} status={ticket.status} legacyResponse={ticket.staff_response} />
      <div className="flex flex-wrap gap-2">
        <select aria-label="Situação do pedido" className="field w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="aberto">Aberto</option>
          <option value="em_andamento">Em andamento</option>
          <option value="resolvido">Resolvido</option>
        </select>
        <Button size="sm" disabled={saving} onClick={() => onSave(status)}>
          Salvar situação
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="ml-auto text-muted-foreground hover:text-destructive"
          onClick={() => {
            void confirmAction(`Apagar "${ticket.title}" para sempre?`).then((ok) => { if (ok) onDelete(); });
          }}
        >
          <Trash2 /> Apagar
        </Button>
      </div>
    </li>
  );
}
