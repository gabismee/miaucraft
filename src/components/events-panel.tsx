import { MemberName } from "@/components/member-name";
import { Loading } from "@/components/loading";
import { friendlyError } from "@/lib/errors";
import { confirmAction } from "@/components/confirm";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarDays, CalendarPlus, Check, Clock, ImagePlus, Pencil, Trash2, Users, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { LikeButton } from "@/components/like-button";
import { ServerBadge, ServerPicker } from "@/components/server-tag";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StoredImage, UserAvatar } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { uploadImage } from "@/lib/media";
import { useMe } from "@/lib/me";
import { canPostEvents } from "@/lib/permissions";
import { isServer, matchesServer, type ServerFilter, type ServerId } from "@/lib/servers";
import { cn } from "@/lib/utils";

type Form = { id: string | null; title: string; when: string; description: string; server: ServerId; file: File | null };
const emptyForm = (): Form => ({ id: null, title: "", when: "", description: "", server: "ambos", file: null });

/** Server events: everyone sees, likes and says they are going; only ADMs create, edit and delete. */
export function EventsPanel({ filter, showPast }: { filter: ServerFilter; showPast: boolean }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const admin = !!me && canPostEvents(me.role);
  // `id: null` is a new event; otherwise the one being edited.
  const [form, setForm] = useState<Form | null>(null);

  const events = useQuery({
    queryKey: ["events"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("events")
        .select("*, event_attendees(user_id, profile:profiles(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font)), event_likes(user_id)")
        .order("starts_at")
        .limit(300);
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["events"] });
  const onError = (e: Error) => toast.error(friendlyError(e));

  const save = useMutation({
    mutationFn: async () => {
      if (!me || !form) return;
      if (form.title.trim().length < 2) throw new Error("Dê um nome ao evento.");
      const date = new Date(form.when);
      if (!form.when || Number.isNaN(date.getTime())) throw new Error("Escolha o dia e a hora do evento.");
      const fields = { title: form.title.trim(), description: form.description.trim(), starts_at: date.toISOString(), server: form.server };
      const image = form.file ? { image_url: await uploadImage(me.id, form.file) } : {};
      const { error } = form.id
        ? await supabase.from("events").update({ ...fields, ...image }).eq("id", form.id)
        : await supabase.from("events").insert({ ...fields, ...image, created_by: me.id });
      if (error) throw new Error("Não foi possível salvar o evento.");
    },
    onSuccess: () => {
      toast.success(form?.id ? "Evento atualizado." : "Evento publicado!");
      setForm(null);
      refresh();
    },
    onError,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("events").delete().eq("id", id);
      if (error) throw new Error("Não foi possível apagar o evento.");
    },
    onSuccess: refresh,
    onError,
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
    onSuccess: refresh,
    onError,
  });

  // Each member adds or removes only their own like.
  const like = useMutation({
    mutationFn: async (v: { eventId: string; on: boolean }) => {
      if (!me) return;
      const { error } = v.on
        ? await supabase.from("event_likes").insert({ event_id: v.eventId, user_id: me.id })
        : await supabase.from("event_likes").delete().eq("event_id", v.eventId).eq("user_id", me.id);
      if (error) throw new Error("Não foi possível curtir o evento.");
    },
    onSuccess: refresh,
    onError,
  });

  const now = Date.now();
  const visible = (events.data ?? []).filter((e) => matchesServer(e.server, filter));
  const upcoming = visible.filter((e) => new Date(e.starts_at).getTime() >= now);
  const past = visible.filter((e) => new Date(e.starts_at).getTime() < now).reverse();

  const card = (e: NonNullable<typeof events.data>[number], done: boolean) => {
    const date = new Date(e.starts_at);
    const going = e.event_attendees;
    const iGo = !!me && going.some((a) => a.user_id === me.id);
    const liked = !!me && e.event_likes.some((l) => l.user_id === me.id);
    return (
      <li key={e.id} className={cn("flex gap-3 rounded-sm border border-border bg-card p-4 shadow-block", done && "opacity-70")}>
        <div className="flex h-fit w-14 shrink-0 flex-col items-center rounded-sm bg-accent py-2 text-accent-foreground">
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
              <div className="flex items-center gap-3 text-muted-foreground">
                <button
                  aria-label={`Editar evento ${e.title}`}
                  className="hover:text-primary"
                  onClick={() => {
                    setForm({
                      id: e.id,
                      title: e.title,
                      when: format(date, "yyyy-MM-dd'T'HH:mm"),
                      description: e.description ?? "",
                      server: isServer(e.server) ? e.server : "ambos",
                      file: null,
                    });
                    document.getElementById("eventos-titulo")?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                >
                  <Pencil className="size-4" />
                </button>
                <button
                  aria-label={`Apagar evento ${e.title}`}
                  className="hover:text-destructive"
                  onClick={() => {
                    void confirmAction(`Apagar o evento "${e.title}"?`).then((ok) => { if (ok) remove.mutate(e.id); });
                  }}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            )}
          </div>
          <p className="flex items-center gap-1.5 text-sm font-bold text-secondary-foreground">
            <Clock className="size-4 shrink-0" />
            {format(date, "EEEE, d 'de' MMMM 'às' HH:mm", { locale: ptBR })}
          </p>
          {e.description && <p className="whitespace-pre-wrap break-words text-sm">{e.description}</p>}
          {e.image_url && <StoredImage path={e.image_url} alt={`Imagem do evento ${e.title}`} />}
          <div className="space-y-2 border-t border-border pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <LikeButton
                liked={liked}
                count={e.event_likes.length}
                disabled={like.isPending}
                label={`o evento ${e.title}`}
                onToggle={() => like.mutate({ eventId: e.id, on: !liked })}
              />
              <p className="flex items-center gap-1.5 text-sm font-bold text-muted-foreground">
                <Users className="size-4" />
                {going.length === 0
                  ? done ? "Ninguém marcou presença" : "Ninguém confirmou ainda"
                  : `${going.length} ${going.length === 1 ? "pessoa" : "pessoas"} ${done ? "marcaram presença" : "vão participar"}`}
              </p>
              {!done && (
                <Button
                  size="sm"
                  className="ml-auto"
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
                      <UserAvatar name={a.profile?.display_name ?? "Jogador"} path={a.profile?.avatar_url ?? null} frame={a.profile?.avatar_frame ?? null} className="size-6 rounded-full" />
                      <MemberName profile={a.profile} />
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
    <section className="space-y-4" aria-labelledby="eventos-titulo">
      <div className="flex items-center justify-between gap-3">
        <h2 id="eventos-titulo" className="flex items-center gap-2 text-xl font-semibold">
          <CalendarDays className="size-5 text-primary" /> Eventos
        </h2>
        {admin && (
          <Button size="sm" variant={form ? "outline" : "default"} onClick={() => setForm(form ? null : emptyForm())}>
            {form ? "Cancelar" : (<><CalendarPlus /> Novo evento</>)}
          </Button>
        )}
      </div>

      {admin && form && (
        <form
          className="space-y-3 rounded-sm border border-border bg-card p-4 shadow-block"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <p className="text-sm font-bold">{form.id ? "Editar evento" : "Novo evento"}</p>
          <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Nome do evento" aria-label="Nome do evento" maxLength={120} />
          <div className="space-y-1">
            <Label htmlFor="when">Dia e hora</Label>
            <Input id="when" type="datetime-local" value={form.when} onChange={(e) => setForm({ ...form, when: e.target.value })} />
          </div>
          <Textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="O que vai acontecer? Onde encontrar a galera no servidor?"
            aria-label="Descrição do evento"
            rows={4}
            maxLength={2000}
          />
          <ServerPicker value={form.server} onChange={(server) => setForm({ ...form, server })} />
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-full border border-input px-3 py-1.5 text-sm font-semibold hover:bg-muted">
              <ImagePlus className="size-4" /> {form.id ? "Trocar imagem" : "Imagem"}
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => setForm({ ...form, file: e.target.files?.[0] ?? null })} />
            </label>
            {form.file && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                {form.file.name}
                <button type="button" onClick={() => setForm({ ...form, file: null })} aria-label="Remover imagem">
                  <X className="size-3" />
                </button>
              </span>
            )}
            <Button type="submit" className="ml-auto" disabled={save.isPending}>
              {save.isPending ? "Salvando…" : form.id ? "Salvar" : "Publicar evento"}
            </Button>
          </div>
        </form>
      )}

      {events.isLoading && <Loading />}
      {events.data && upcoming.length === 0 && (
        <p className="rounded-sm border border-border bg-card/60 p-8 text-center text-muted-foreground">Nenhum evento marcado por enquanto.</p>
      )}
      <ul className="space-y-4">{upcoming.map((e) => card(e, false))}</ul>
      {showPast && past.length > 0 && (
        <>
          <h3 className="text-lg font-semibold text-muted-foreground">Já aconteceram</h3>
          <ul className="space-y-4">{past.slice(0, 20).map((e) => card(e, true))}</ul>
        </>
      )}
    </section>
  );
}
