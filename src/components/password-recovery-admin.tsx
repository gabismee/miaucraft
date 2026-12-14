import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loading } from "@/components/loading";
import { confirmAction } from "@/components/confirm";
import { supabase } from "@/integrations/supabase/client";
import { approvePasswordRecovery } from "@/lib/password-recovery.functions";
import { friendlyError } from "@/lib/errors";
import { timeAgo } from "@/components/user-avatar";

export function PasswordRecoveryAdmin() {
  const client = useQueryClient();
  const approve = useServerFn(approvePasswordRecovery);
  const [issued, setIssued] = useState<{ nick: string; code: string } | null>(null);
  const requests = useQuery({
    queryKey: ["password-recoveries"],
    refetchInterval: 10000,
    queryFn: async () => {
      const { data, error } = await supabase.from("password_recoveries").select("id,login_name,details,status,expires_at,created_at").in("status", ["pending", "approved"]).order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return data;
    },
  });
  const decide = useMutation({
    mutationFn: async (v: { id: string; nick: string; approve: boolean }) => {
      if (v.approve) {
        if (!(await confirmAction("Liberar recuperação após confirmar a identidade?", `Confirme com ${v.nick}, por um contato que você já conhece, que foi essa pessoa quem pediu a recuperação. Não libere apenas pelo nick ou pela descrição.`))) return;
        const result = await approve({ data: { id: v.id } });
        setIssued({ nick: v.nick, code: result.code });
      } else {
        if (!(await confirmAction("Recusar recuperação?", `O pedido de ${v.nick} não poderá ser usado para alterar a senha.`))) return;
        const { error } = await supabase.rpc("decide_password_recovery", { _id: v.id });
        if (error) throw error;
        toast.success("Pedido recusado.");
      }
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ["password-recoveries"] }),
    onError: (e) => toast.error(friendlyError(e)),
  });
  return <section className="space-y-5">
    <h2 className="text-xl font-semibold">Recuperação de senha</h2>
    <p className="text-sm text-muted-foreground">Confirme a identidade por um contato conhecido antes de liberar. Só ADMs veem estes pedidos.</p>
    {issued && <div className="space-y-3 rounded-md border border-border bg-muted/40 p-4">
      <p className="font-medium">Código para {issued.nick}</p>
      <p className="text-sm text-muted-foreground">Envie em particular para a pessoa confirmada. Válido por 1 hora, para uma única troca. Gerar outro código invalida o anterior.</p>
      <div className="flex gap-2"><Input aria-label="Código de recuperação" readOnly value={issued.code} className="min-w-0 font-mono text-sm" /><Button size="icon" variant="outline" title="Copiar código" aria-label="Copiar código" onClick={async () => { try { await navigator.clipboard.writeText(issued.code); toast.success("Código copiado."); } catch { toast.error("Não foi possível copiar. Selecione o código e copie."); } }}><Copy /></Button></div>
      <Button variant="ghost" size="sm" onClick={() => setIssued(null)}><X /> Fechar código</Button>
    </div>}
    {requests.isPending ? <Loading /> : requests.isError ? <p className="text-destructive">Não foi possível carregar os pedidos.</p> : requests.data?.length === 0 ? <p className="text-muted-foreground">Nenhum pedido pendente.</p> : <ul className="divide-y divide-border">
      {requests.data?.map((r) => <li key={r.id} className="space-y-3 py-4">
        <div className="flex flex-wrap justify-between gap-2"><strong>{r.login_name}</strong><span className="text-sm text-muted-foreground">{timeAgo(r.created_at)} · {r.status === "approved" ? "Código liberado" : "Aguardando confirmação"}</span></div>
        <p className="whitespace-pre-wrap break-words text-sm">{r.details}</p>
        <div className="flex flex-wrap gap-2"><Button size="sm" disabled={decide.isPending} onClick={() => decide.mutate({ id: r.id, nick: r.login_name, approve: true })}><Check />{r.status === "approved" ? "Gerar outro código" : "Confirmar e liberar"}</Button><Button size="sm" variant="outline" disabled={decide.isPending} onClick={() => decide.mutate({ id: r.id, nick: r.login_name, approve: false })}><X />Recusar</Button></div>
      </li>)}
    </ul>}
  </section>;
}