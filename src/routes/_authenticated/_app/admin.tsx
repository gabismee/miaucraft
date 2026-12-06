import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { timeAgo, UserAvatar } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { removeMember } from "@/lib/admin.functions";
import { useMe } from "@/lib/me";
import { isValidUsername, normalizeUsername } from "@/lib/username";
import { canManageMembers, canModerate, ROLE_LABEL, topRole, type Role } from "@/lib/permissions";

export const Route = createFileRoute("/_authenticated/_app/admin")({
  head: () => ({ meta: [{ title: "Administração — SmiauP" }] }),
  component: Admin,
});

const onError = (e: Error) => toast.error(e.message);
const STATUS_LABEL: Record<string, string> = {
  pending: "Aguardando",
  approved: "Aprovado",
  rejected: "Recusado",
  banned: "Banido",
};

function Admin() {
  const { data: me } = useMe();
  if (!me) return null;
  if (!canModerate(me.role)) {
    return <p className="text-muted-foreground">Esta área é só para a administração.</p>;
  }
  const admin = canManageMembers(me.role);
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold">Administração</h1>
      <Tabs defaultValue={admin ? "membros" : "denuncias"}>
        <TabsList className="h-auto flex-wrap">
          {admin && <TabsTrigger value="membros">Membros</TabsTrigger>}
          {admin && <TabsTrigger value="convites">Convites</TabsTrigger>}
          <TabsTrigger value="denuncias">Denúncias</TabsTrigger>
          <TabsTrigger value="suporte">Suporte</TabsTrigger>
        </TabsList>
        {admin && (
          <TabsContent value="membros">
            <Members myId={me.id} />
          </TabsContent>
        )}
        {admin && (
          <TabsContent value="convites">
            <Invites myId={me.id} />
          </TabsContent>
        )}
        <TabsContent value="denuncias">
          <Reports />
        </TabsContent>
        <TabsContent value="suporte">
          <Tickets />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Members({ myId }: { myId: string }) {
  const qc = useQueryClient();
  const removeFn = useServerFn(removeMember);

  const members = useQuery({
    queryKey: ["admin-members"],
    queryFn: async () => {
      const [profiles, roles, invites] = await Promise.all([
        supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(1000),
        supabase.from("user_roles").select("user_id, role").limit(1000),
        supabase.from("invites").select("used_by, note").not("used_by", "is", null).limit(1000),
      ]);
      if (profiles.error) throw profiles.error;
      return profiles.data.map((p) => ({
        ...p,
        role: topRole((roles.data ?? []).filter((r) => r.user_id === p.id).map((r) => r.role)),
        inviteNote: invites.data?.find((i) => i.used_by === p.id)?.note ?? "",
      }));
    },
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin-members"] });
    qc.invalidateQueries({ queryKey: ["pending-count"] });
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

  const sorted = [...(members.data ?? [])].sort(
    (a, b) => Number(b.status === "pending") - Number(a.status === "pending"),
  );

  return (
    <ul className="space-y-2">
      {sorted.some((m) => m.status === "pending") && (
        <li className="rounded-sm bg-accent p-3 text-sm font-semibold text-accent-foreground">
          Há pedidos de entrada esperando você aceitar ou recusar.
        </li>
      )}
      {members.isLoading && <li className="text-muted-foreground">Carregando…</li>}
      {sorted.map((m) => (
        <li key={m.id} className="flex flex-wrap items-center gap-3 rounded-sm border border-border bg-card p-3">
          <UserAvatar name={m.display_name} path={m.avatar_url} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">
              {m.display_name} {m.id === myId && <span className="text-xs text-muted-foreground">(você)</span>}
            </p>
            <p className="text-xs text-muted-foreground">
              <span className={m.status === "pending" ? "font-semibold text-gold" : m.status === "banned" ? "font-semibold text-destructive" : ""}>
                {STATUS_LABEL[m.status] ?? m.status}
              </span>{" "}
              · entrou {timeAgo(m.created_at)}
              {m.inviteNote ? ` · convite: ${m.inviteNote}` : ""}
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
                <Button size="sm" variant="outline" onClick={() => setStatus.mutate({ id: m.id, status: "rejected" })}>
                  Recusar
                </Button>
              )}
              {m.status === "approved" && (
                <Button size="sm" variant="destructive" onClick={() => setStatus.mutate({ id: m.id, status: "banned" })}>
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
                  if (window.confirm(`Remover ${m.display_name} para sempre? Tudo o que a pessoa escreveu será apagado.`))
                    remove.mutate(m.id);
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

function Invites({ myId }: { myId: string }) {
  const qc = useQueryClient();
  const [note, setNote] = useState("");

  const invites = useQuery({
    queryKey: ["invites"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("invites")
        .select("id, code, note, username, used_at, created_at, used:profiles!invites_used_by_fkey(display_name)")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["invites"] });

  const create = useMutation({
    mutationFn: async () => {
      const username = normalizeUsername(note);
      if (!isValidUsername(username)) {
        throw new Error("Escreva o nome da pessoa: de 3 a 24 letras ou números, sem espaços.");
      }
      const { error } = await supabase.from("invites").insert({ created_by: myId, note: note.trim(), username });
      if (error) throw error;
    },
    onSuccess: () => {
      setNote("");
      refresh();
    },
    onError,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("invites").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError,
  });

  async function copy(code: string) {
    await navigator.clipboard.writeText(`${window.location.origin}/auth?convite=${code}`);
    toast.success("Link do convite copiado!");
  }

  return (
    <div className="space-y-4">
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        <Input
          className="max-w-xs"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Nome da pessoa convidada"
          maxLength={24}
        />
        <Button type="submit" disabled={create.isPending}>
          Gerar convite
        </Button>
      </form>
      <p className="text-sm text-muted-foreground">
        Cada convite vale uma única vez e só funciona com o nome que você escrever aqui. Combine esse nome com a pessoa.
      </p>
      <ul className="space-y-2">
        {invites.data?.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center gap-3 rounded-sm border border-border bg-card p-3">
            <code className="rounded-sm bg-muted px-2 py-1 font-mono text-sm">{i.code}</code>
            <span className="min-w-0 flex-1 text-sm text-muted-foreground">
              para <strong className="text-foreground">{i.username || "—"}</strong> ·{" "}
              {i.used_at ? `usado por ${i.used?.display_name ?? "alguém"}` : "ainda não usado"}
            </span>
            {!i.used_at && (
              <Button size="sm" variant="outline" onClick={() => copy(i.code)}>
                <Copy /> Copiar link
              </Button>
            )}
            <Button size="icon" variant="ghost" aria-label="Apagar convite" onClick={() => remove.mutate(i.id)}>
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Reports() {
  const qc = useQueryClient();
  const reports = useQuery({
    queryKey: ["reports"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("message_reports")
        .select(
          "id, reason, status, created_at, reporter:profiles(display_name), message:messages(id, content, deleted, author:profiles(display_name), community:communities(name))",
        )
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["reports"] });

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

  return (
    <ul className="space-y-2">
      {reports.data?.length === 0 && <li className="text-muted-foreground">Nenhuma denúncia.</li>}
      {reports.data?.map((r) => (
        <li key={r.id} className="space-y-2 rounded-sm border border-border bg-card p-3">
          <p className="text-xs text-muted-foreground">
            <span className={r.status === "pendente" ? "font-semibold text-gold" : ""}>
              {r.status === "pendente" ? "Pendente" : "Resolvida"}
            </span>{" "}
            · denunciada por {r.reporter?.display_name ?? "alguém"} {timeAgo(r.created_at)} em{" "}
            {r.message?.community?.name ?? "comunidade"}
          </p>
          <blockquote className="rounded-sm bg-muted p-2 text-sm">
            <span className="font-semibold">{r.message?.author?.display_name ?? "Jogador"}: </span>
            {r.message?.deleted ? <em>mensagem excluída</em> : r.message?.content}
          </blockquote>
          {r.reason && <p className="text-sm">Motivo: {r.reason}</p>}
          {r.status === "pendente" && (
            <div className="flex flex-wrap gap-2">
              {r.message && !r.message.deleted && (
                <Button size="sm" variant="destructive" onClick={() => resolve.mutate({ id: r.id, messageId: r.message!.id })}>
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
  const qc = useQueryClient();
  const tickets = useQuery({
    queryKey: ["all-tickets"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("support_tickets")
        .select("*, author:profiles(display_name)")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });

  const update = useMutation({
    mutationFn: async (v: { id: string; status: string; staff_response: string }) => {
      const { error } = await supabase
        .from("support_tickets")
        .update({ status: v.status, staff_response: v.staff_response })
        .eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Pedido atualizado.");
      qc.invalidateQueries({ queryKey: ["all-tickets"] });
    },
    onError,
  });

  return (
    <ul className="space-y-2">
      {tickets.data?.length === 0 && <li className="text-muted-foreground">Nenhum pedido.</li>}
      {tickets.data?.map((t) => (
        <TicketRow key={t.id} ticket={t} onSave={(status, staff_response) => update.mutate({ id: t.id, status, staff_response })} />
      ))}
    </ul>
  );
}

function TicketRow({
  ticket,
  onSave,
}: {
  ticket: {
    title: string;
    description: string;
    kind: string;
    status: string;
    staff_response: string;
    created_at: string;
    author: { display_name: string } | null;
  };
  onSave: (status: string, response: string) => void;
}) {
  const [status, setStatus] = useState(ticket.status);
  const [response, setResponse] = useState(ticket.staff_response);
  return (
    <li className="space-y-2 rounded-sm border border-border bg-card p-3">
      <p className="text-xs text-muted-foreground">
        <span className="font-semibold text-secondary-foreground">{ticket.kind === "erro" ? "Erro" : "Suporte"}</span> ·{" "}
        {ticket.author?.display_name ?? "Jogador"} · {timeAgo(ticket.created_at)}
      </p>
      <h3 className="font-sans text-base font-semibold">{ticket.title}</h3>
      {ticket.description && <p className="whitespace-pre-wrap break-words text-sm">{ticket.description}</p>}
      <Textarea
        value={response}
        onChange={(e) => setResponse(e.target.value)}
        placeholder="Resposta para o membro…"
        rows={2}
        maxLength={2000}
      />
      <div className="flex flex-wrap gap-2">
        <select aria-label="Situação do pedido" className="field w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="aberto">Aberto</option>
          <option value="em_andamento">Em andamento</option>
          <option value="resolvido">Resolvido</option>
        </select>
        <Button size="sm" onClick={() => onSave(status, response.trim())}>
          Salvar
        </Button>
      </div>
    </li>
  );
}
