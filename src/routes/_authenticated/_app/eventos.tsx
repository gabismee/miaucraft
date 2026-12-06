import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarPlus, Check, Clock, ImagePlus, Trash2, Users, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StoredImage, UserAvatar } from "@/components/user-avatar";
import { ServerBadge, ServerFilterBar, ServerPicker } from "@/components/server-tag";
import { matchesServer, type ServerFilter, type ServerId } from "@/lib/servers";
import { supabase } from "@/integrations/supabase/client";
import { uploadImage } from "@/lib/media";
import { useMe } from "@/lib/me";
import { canPostEvents } from "@/lib/permissions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_app/eventos")({
  head: () => ({ meta: [{ title: "Eventos do servidor — MiauCraft" }] }),
  component: Events,
});

function Events() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const admin = !!me && canPostEvents(me.role);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [server, setServer] = useState<ServerId>("ambos");
  const [filter, setFilter] = useState<ServerFilter>("todos");

  const events = useQuery({
    queryKey: ["events"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("events")
        .select("*, event_attendees(user_id, profile:profiles(id, display_name, avatar_url))")
        .order("starts_at")
        .limit(300);
      if (error) throw error;
      return data;
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      if (!me) return;
      if (title.trim().length < 2) throw new Error("Dê um nome ao evento.");
      const date = new Date(when);
      if (!when || Number.isNaN(date.getTime())) throw new Error("Escolha o dia e a hora do evento.");
      const image_url = file ? await uploadImage(me.id, file) : null;
      const { error } = await supabase.from("events").insert({
        created_by: me.id,
        title: title.trim(),
        description: description.trim(),
        starts_at: date.toISOString(),
        image_url,
        server,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setTitle("");
      setWhen("");
      setDescription("");
      setFile(null);
      setOpen(false);
      toast.success("Evento publicado!");
      qc.invalidateQueries({ queryKey: ["events"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("events").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["events"] }),
    onError: (e) => toast.error(e.message),
  });

  // Each member marks (or unmarks) only their own presence.
  const attend = useMutation({
    mutationFn: async (v: { eventId: string; going: boolean }) => {
      if (!me) return;
      const { error } = v.going
        ? await supabase.from("event_attendees").insert({ event_id: v.eventId, user_id: me.id })
        : await supabase.from("event_attendees").delete().eq("event_id", v.eventId).eq("user_id", me.id);
      if (error) throw new Error("Não foi possível atualizar a sua presença.");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["events"] }),
    onError: (e) => toast.error(e.message),
  });

  const now = Date.now();
  const visible = (events.data ?? []).filter((e) => matchesServer(e.server, filter));
  const upcoming = visible.filter((e) => new Date(e.starts_at).getTime() >= now);
  const past = visible.filter((e) => new Date(e.starts_at).getTime() < now).reverse();

  const card = (e: NonNullable<typeof events.data>[number], done: boolean) => {
    const date = new Date(e.starts_at);
    const going = e.event_attendees;
    const iGo = !!me && going.some((a) => a.user_id === me.id);
    return (
      <li key={e.id} className={cn("flex gap-4 rounded-sm border border-border bg-card p-4 shadow-block", done && "opacity-70")}>
        <div className="flex h-fit w-16 shrink-0 flex-col items-center rounded-sm bg-accent py-2 text-accent-foreground">
          <span className="font-display text-3xl font-bold leading-none">{format(date, "d")}</span>
          <span className="text-xs font-bold uppercase">{format(date, "MMM", { locale: ptBR })}</span>
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <ServerBadge server={e.server} />
              <h3 className="break-words text-xl font-semibold">{e.title}</h3>
            </div>
            {admin && (
              <button
                aria-label={`Apagar evento ${e.title}`}
                className="text-muted-foreground hover:text-destructive"
                onClick={() => {
                  if (window.confirm(`Apagar o evento "${e.title}"?`)) remove.mutate(e.id);
                }}
              >
                <Trash2 className="size-4" />
              </button>
            )}
          </div>
          <p className="flex items-center gap-1.5 text-sm font-bold text-secondary-foreground">
            <Clock className="size-4" />
            {format(date, "EEEE, d 'de' MMMM 'às' HH:mm", { locale: ptBR })}
          </p>
          {e.description && <p className="whitespace-pre-wrap break-words text-sm">{e.description}</p>}
          {e.image_url && <StoredImage path={e.image_url} alt={`Imagem do evento ${e.title}`} />}
          <div className="space-y-2 border-t border-border pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-sm font-bold text-muted-foreground">
                <Users className="size-4" />
                {going.length === 0
                  ? done ? "Ninguém marcou presença" : "Ninguém confirmou ainda"
                  : `${going.length} ${going.length === 1 ? "pessoa" : "pessoas"} ${done ? "marcaram presença" : "vão participar"}`}
              </p>
              {!done && (
                <Button
                  size="sm"
                  variant={iGo ? "outline" : "default"}
                  aria-pressed={iGo}
                  disabled={attend.isPending}
                  onClick={() => attend.mutate({ eventId: e.id, going: !iGo })}
                >
                  {iGo ? (<><Check /> Vou participar</>) : "Vou participar"}
                </Button>
              )}
            </div>
            {going.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label={`Quem vai ao evento ${e.title}`}>
                {going.map((a) => (
                  <li key={a.user_id}>
                    <Link
                      to="/membro/$userId"
                      params={{ userId: a.user_id }}
                      className="flex items-center gap-1.5 rounded-full border border-border bg-background py-0.5 pr-2.5 pl-0.5 text-xs font-bold hover:border-primary"
                    >
                      <UserAvatar name={a.profile?.display_name ?? "Jogador"} path={a.profile?.avatar_url ?? null} className="size-6 rounded-full" />
                      {a.profile?.display_name ?? "Jogador"}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </li>
    );
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="title-marker text-3xl font-bold">Eventos do servidor</h1>
        {admin && (
          <Button variant={open ? "outline" : "gold"} onClick={() => setOpen((o) => !o)}>
            {open ? "Cancelar" : (<><CalendarPlus /> Novo evento</>)}
          </Button>
        )}
      </div>

      {admin && open && (
        <form
          className="space-y-3 rounded-sm border border-border bg-card p-4 shadow-block"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
        >
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nome do evento" maxLength={120} />
          <div className="space-y-1">
            <Label htmlFor="when">Dia e hora</Label>
            <Input id="when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
          </div>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="O que vai acontecer? Onde encontrar a galera no servidor?"
            rows={4}
            maxLength={2000}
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
              {create.isPending ? "Publicando…" : "Publicar evento"}
            </Button>
          </div>
        </form>
      )}

      <ServerFilterBar value={filter} onChange={setFilter} />

      {events.isLoading && <p className="text-muted-foreground">Carregando…</p>}
      {events.data && upcoming.length === 0 && (
        <p className="rounded-sm border border-border bg-card/60 p-8 text-center text-muted-foreground">
          Nenhum evento marcado por enquanto.
        </p>
      )}
      <ul className="space-y-4">{upcoming.map((e) => card(e, false))}</ul>
      {past.length > 0 && (
        <>
          <h2 className="text-xl font-semibold">Já aconteceram</h2>
          <ul className="space-y-4">{past.slice(0, 20).map((e) => card(e, true))}</ul>
        </>
      )}
    </div>
  );
}
