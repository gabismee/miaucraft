import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loading } from "@/components/loading";
import { friendlyError } from "@/lib/errors";
import { confirmAction } from "@/components/confirm";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, ImagePlus, MessageCircle, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AuthorLine, StoredImage } from "@/components/user-avatar";
import { ServerBadge, ServerFilterBar, ServerPicker } from "@/components/server-tag";
import { matchesServer, type ServerFilter, type ServerId } from "@/lib/servers";
import { supabase } from "@/integrations/supabase/client";
import { uploadImage } from "@/lib/media";
import { useMe } from "@/lib/me";
import { canModerate } from "@/lib/permissions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_app/mural")({
  head: () => ({ meta: [
    { title: "Mural: trocas, doações e grupos — MiauCraft" },
    { name: "description", content: "Encontre trocas, serviços, doações e grupos nos servidores do MiauCraft." },
    { property: "og:title", content: "Mural: trocas, doações e grupos — MiauCraft" },
    { property: "og:description", content: "Encontre trocas, serviços, doações e grupos nos servidores do MiauCraft." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Market,
});

const KINDS = {
  troca: { label: "Troca", price: "O que você quer em troca?" },
  venda: { label: "Venda", price: "Preço (ex.: 10 diamantes)" },
  servico: { label: "Serviço", price: "Quanto cobra? (ex.: 5 esmeraldas por hora)" },
  procuro: { label: "Procuro", price: "O que oferece em troca?" },
  doacao: { label: "Doação", price: "Como retirar? (ex.: baú na base principal)" },
  grupo: { label: "Procurando grupo", price: "Para quê? (ex.: explorar o Nether, construir, projeto X)" },
} as const;
type Kind = keyof typeof KINDS;
const isKind = (k: string): k is Kind => k in KINDS;

function Market() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<Kind | "todos">("todos");
  const [kind, setKind] = useState<Kind>("troca");
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [server, setServer] = useState<ServerId>("ambos");
  const [serverFilter, setServerFilter] = useState<ServerFilter>("todos");

  const list = useQuery({
    queryKey: ["market"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("market_listings")
        .select("*, author:profiles(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font)")
        .order("closed")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["market"] });
  const onError = (e: Error) => toast.error(friendlyError(e));

  const create = useMutation({
    mutationFn: async () => {
      if (!me) return;
      if (title.trim().length < 2) throw new Error("Escreva o que você está anunciando.");
      const image_url = file ? await uploadImage(me.id, file) : null;
      const { error } = await supabase.from("market_listings").insert({
        author_id: me.id,
        kind,
        title: title.trim(),
        price: price.trim(),
        description: description.trim(),
        image_url,
        server,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setTitle("");
      setPrice("");
      setDescription("");
      setFile(null);
      setOpen(false);
      refresh();
    },
    onError,
  });

  const setClosed = useMutation({
    mutationFn: async (v: { id: string; closed: boolean }) => {
      const { error } = await supabase.from("market_listings").update({ closed: v.closed }).eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("market_listings").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError,
  });

  const shown = list.data?.filter((l) => (filter === "todos" || l.kind === filter) && matchesServer(l.server, serverFilter)) ?? [];
  const pill = (active: boolean) =>
    cn(
      "rounded-full px-4 py-1.5 text-sm font-bold",
      active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-accent",
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="title-marker text-3xl font-bold">Mural</h1>
          <p className="mt-1 text-sm text-muted-foreground">Trocas, vendas, serviços, doações e gente procurando grupo para jogar.</p>
        </div>
        <Button variant={open ? "outline" : "default"} onClick={() => setOpen((o) => !o)}>
          {open ? "Cancelar" : (<><Plus /> Novo anúncio</>)}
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
          <div className="flex flex-wrap gap-2">
            {(Object.keys(KINDS) as Kind[]).map((k) => (
              <button key={k} type="button" aria-pressed={kind === k} className={pill(kind === k)} onClick={() => setKind(k)}>
                {KINDS[k].label}
              </button>
            ))}
          </div>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === "grupo" ? "O que você quer fazer? (ex.: Grupo para explorar o End)" : "O que é? (ex.: Picareta de netherite)"} maxLength={80} />
          <Input value={price} onChange={(e) => setPrice(e.target.value)} placeholder={KINDS[kind].price} maxLength={80} />
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Detalhes (opcional)"
            rows={3}
            maxLength={1000}
          />
          <ServerPicker value={server} onChange={setServer} />
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-full border border-input px-3 py-1.5 text-sm font-semibold hover:bg-muted">
              <ImagePlus className="size-4" /> Imagem
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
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
              {create.isPending ? "Anunciando…" : "Anunciar"}
            </Button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        <button aria-pressed={filter === "todos"} className={pill(filter === "todos")} onClick={() => setFilter("todos")}>
          Todos
        </button>
        {(Object.keys(KINDS) as Kind[]).map((k) => (
          <button key={k} aria-pressed={filter === k} className={pill(filter === k)} onClick={() => setFilter(k)}>
            {KINDS[k].label}
          </button>
        ))}
      </div>

      <ServerFilterBar value={serverFilter} onChange={setServerFilter} />

      {list.isLoading && <Loading />}
      {list.data && shown.length === 0 && (
        <p className="rounded-sm border border-border bg-card/60 p-8 text-center text-muted-foreground">
          Nenhum anúncio por aqui ainda.
        </p>
      )}
      <ul className="grid gap-4 sm:grid-cols-2">
        {shown.map((l) => {
          const mine = me?.id === l.author_id;
          return (
            <li
              key={l.id}
              className={cn("flex flex-col gap-3 rounded-sm border border-border bg-card p-4 shadow-block", l.closed && "opacity-70")}
            >
              <div className="flex items-start justify-between gap-2">
                <AuthorLine author={l.author} at={l.created_at} />
                {me && (mine || canModerate(me.role)) && (
                  <button
                    aria-label={`Apagar anúncio ${l.title}`}
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => {
                      void confirmAction(`Apagar o anúncio "${l.title}"?`).then((ok) => { if (ok) remove.mutate(l.id); });
                    }}
                  >
                    <Trash2 className="size-4" />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="rounded-full bg-secondary px-2.5 py-0.5 text-secondary-foreground">
                  {isKind(l.kind) ? KINDS[l.kind].label : l.kind}
                </span>
                <ServerBadge server={l.server} />
                {l.closed && <span className="rounded-full bg-muted px-2.5 py-0.5 text-muted-foreground">Concluído</span>}
              </div>
              <h2 className="break-words text-xl font-semibold">{l.title}</h2>
              {l.price && <p className="break-words font-bold text-gold">{l.price}</p>}
              {l.description && <p className="whitespace-pre-wrap break-words text-sm">{l.description}</p>}
              {l.image_url && <StoredImage path={l.image_url} alt={`Imagem do anúncio ${l.title}`} />}
              <div className="mt-auto flex flex-wrap gap-2 pt-1">
                {mine ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={setClosed.isPending}
                    onClick={() => setClosed.mutate({ id: l.id, closed: !l.closed })}
                  >
                    {l.closed ? (<><RotateCcw /> Reabrir</>) : (<><CheckCircle2 /> Marcar como concluído</>)}
                  </Button>
                ) : (
                  !l.closed && (
                    <Button size="sm" variant="outline" asChild>
                      <Link to="/membro/$userId" params={{ userId: l.author_id }} search={{ aba: "mural" }}>
                        <MessageCircle /> Deixar recado para combinar
                      </Link>
                    </Button>
                  )
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
