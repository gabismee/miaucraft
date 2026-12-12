import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, MessageCircle, Send } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loading } from "@/components/loading";
import { timeAgo } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/errors";
import { useMe } from "@/lib/me";
import { canReplyToTicket } from "@/lib/support";

export function SupportConversation({ ticketId, status, legacyResponse }: {
  ticketId: string;
  status: string;
  legacyResponse: string;
}) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [content, setContent] = useState("");
  const key = ["support-messages", ticketId, me?.id];
  const messages = useQuery({
    queryKey: key,
    enabled: open && !!me,
    refetchInterval: 5000,
    queryFn: async () => {
      const { data, error } = await supabase.from("support_messages")
        .select("id, author_id, content, staff, created_at")
        .eq("ticket_id", ticketId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data.reverse();
    },
  });
  const send = useMutation({
    mutationFn: async () => {
      if (!me) throw new Error("Entre na sua conta para responder.");
      if (!canReplyToTicket(status)) throw new Error("Este pedido foi resolvido.");
      const text = content.trim();
      if (!text) throw new Error("Escreva uma mensagem.");
      const { error } = await supabase.from("support_messages").insert({
        ticket_id: ticketId, author_id: me.id, content: text,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setContent("");
      void qc.invalidateQueries({ queryKey: key });
      toast.success("Mensagem enviada.");
    },
    onError: (error) => toast.error(friendlyError(error)),
  });

  return <div className="border-t border-border pt-3">
    {legacyResponse && <p className="mb-3 whitespace-pre-wrap break-words rounded-sm border-l-4 border-primary bg-muted p-3 text-sm">
      <strong className="text-primary">Resposta da equipe: </strong>{legacyResponse}
    </p>}
    <Button type="button" size="sm" variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
      <MessageCircle className="size-4" />{open ? "Fechar conversa" : "Ver conversa e responder"}
      {open ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
    </Button>
    {open && <div className="mt-3 space-y-3">
      {messages.isLoading && <Loading />}
      {messages.isError && <div className="flex flex-wrap items-center gap-2 text-sm text-destructive">
        Não foi possível carregar a conversa.
        <Button type="button" variant="outline" size="sm" onClick={() => void messages.refetch()}>Tentar novamente</Button>
      </div>}
      {messages.data?.length === 0 && <p className="text-sm text-muted-foreground">Ainda não há mensagens nesta conversa.</p>}
      <ol className="max-h-96 space-y-3 overflow-y-auto" aria-label="Mensagens do suporte" aria-live="polite">
        {messages.data?.map((message) => <li key={message.id} className="border-l-2 border-border pl-3 text-sm">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <strong className={message.staff ? "text-primary" : "text-foreground"}>
              {message.staff ? "Equipe" : "Solicitante"}{message.author_id === me?.id ? " (você)" : ""}
            </strong>
            <time className="text-muted-foreground" dateTime={message.created_at} title={new Date(message.created_at).toLocaleString("pt-BR")}>{timeAgo(message.created_at)}</time>
          </div>
          <p className="mt-1 whitespace-pre-wrap break-words">{message.content}</p>
        </li>)}
      </ol>
      {canReplyToTicket(status) ? <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); send.mutate(); }}>
        <Textarea aria-label="Mensagem no suporte" placeholder="Escreva sua resposta…" value={content}
          onChange={(event) => setContent(event.target.value)} maxLength={2000} rows={3} disabled={send.isPending} />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">{content.length}/2000</span>
          <Button type="submit" size="sm" disabled={send.isPending || !content.trim() || !me || messages.isError || messages.isLoading}>
            <Send className="size-4" />{send.isPending ? "Enviando…" : "Enviar mensagem"}
          </Button>
        </div>
      </form> : <p className="text-sm text-muted-foreground">Pedido resolvido. A equipe precisa reabri-lo para continuar a conversa.</p>}
    </div>}
  </div>;
}