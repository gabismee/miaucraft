import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { friendlyError } from "@/lib/errors";
import { createFileRoute } from "@tanstack/react-router";
import { Paperclip, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AttachmentLink } from "@/components/attachment-link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { timeAgo } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { uploadFile } from "@/lib/media";
import { useMe } from "@/lib/me";
import { TICKET_KINDS, type TicketKind, ticketLabel } from "@/lib/support";

export const Route = createFileRoute("/_authenticated/_app/suporte")({
  head: () => ({ meta: [
    { title: "Suporte — MiauCraft" },
    { name: "description", content: "Envie pedidos de suporte, relatos de erros, denúncias e sugestões à administração do MiauCraft." },
    { property: "og:title", content: "Suporte — MiauCraft" },
    { property: "og:description", content: "Envie pedidos de suporte, relatos de erros, denúncias e sugestões à administração do MiauCraft." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Support,
});

const STATUS: Record<string, string> = { aberto: "Aberto", em_andamento: "Em andamento", resolvido: "Resolvido" };

function Support() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [kind, setKind] = useState<TicketKind>("erro");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const tickets = useQuery({
    queryKey: ["my-tickets", me?.id],
    enabled: !!me,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("support_tickets")
        .select("*")
        .eq("author_id", me!.id)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      if (!me) return;
      if (title.trim().length < 3) throw new Error("Escreva um título para o pedido.");
      const attachment_url = file ? await uploadFile(me.id, file) : null;
      const { error } = await supabase.from("support_tickets").insert({
        author_id: me.id,
        kind,
        title: title.trim(),
        description: description.trim(),
        attachment_url,
        attachment_name: file ? file.name.slice(0, 120) : "",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setTitle("");
      setDescription("");
      setFile(null);
      toast.success("Enviado para a administração!");
      qc.invalidateQueries({ queryKey: ["my-tickets"] });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="title-marker text-3xl font-bold">Suporte</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Aqui é anônimo: só a administração vê e responde, e o seu nick não aparece no pedido.
        </p>
      </div>
      <form
        className="space-y-3 rounded-sm border border-border bg-card p-4 shadow-block"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        <div className="flex flex-wrap gap-2">
          {(Object.keys(TICKET_KINDS) as TicketKind[]).map((k) => (
            <Button key={k} type="button" variant={kind === k ? "default" : "outline"} onClick={() => setKind(k)}>
              {TICKET_KINDS[k].button}
            </Button>
          ))}
        </div>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título" maxLength={120} />
        <Textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={TICKET_KINDS[kind].placeholder}
          rows={4}
          maxLength={4000}
        />
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex cursor-pointer items-center gap-2 rounded-full border border-input px-3 py-1.5 text-sm font-semibold hover:bg-muted">
            <Paperclip className="size-4" /> Anexar arquivo
            <input
              type="file"
              accept="image/*,video/mp4,video/webm,video/quicktime,application/pdf,text/plain"
              className="sr-only"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                e.target.value = "";
              }}
            />
          </label>
          {file && (
            <span className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
              <span className="truncate">{file.name}</span>
              <button type="button" onClick={() => setFile(null)} aria-label="Remover arquivo">
                <X className="size-3" />
              </button>
            </span>
          )}
          <Button type="submit" className="ml-auto" disabled={create.isPending}>
            {create.isPending ? "Enviando…" : "Enviar"}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">Aceita imagem, PDF ou texto (.txt) de até 5 MB, ou vídeo de até 50 MB.</p>
      </form>

      <h2 className="text-xl font-semibold">Meus pedidos</h2>
      {tickets.data?.length === 0 && <p className="text-sm text-muted-foreground">Você ainda não enviou pedidos.</p>}
      {tickets.data?.map((t) => (
        <article key={t.id} className="space-y-2 rounded-sm border border-border bg-card p-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-sm bg-secondary px-2 py-0.5 font-semibold text-secondary-foreground">
              {ticketLabel(t.kind)}
            </span>
            <span className="rounded-sm bg-muted px-2 py-0.5 font-semibold">{STATUS[t.status] ?? t.status}</span>
            <span className="text-muted-foreground">{timeAgo(t.created_at)}</span>
          </div>
          <h3 className="font-sans text-base font-semibold">{t.title}</h3>
          {t.description && <p className="whitespace-pre-wrap break-words text-sm">{t.description}</p>}
          {t.attachment_url && <AttachmentLink path={t.attachment_url} name={t.attachment_name} />}
          {t.staff_response && (
            <p className="whitespace-pre-wrap rounded-sm border-l-4 border-primary bg-muted p-3 text-sm">
              <span className="font-semibold text-primary">Resposta da equipe: </span>
              {t.staff_response}
            </p>
          )}
        </article>
      ))}
    </div>
  );
}
