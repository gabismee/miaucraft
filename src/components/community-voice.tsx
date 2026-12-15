import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronDown, Headphones, Mic, MicOff, Phone, PhoneOff, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UserAvatar, type Author } from "@/components/user-avatar";
import { MemberName } from "@/components/member-name";
import { supabase } from "@/integrations/supabase/client";
import { useCommunityMembers } from "@/lib/communities";
import { fetchVoiceOverview, VOICE_CHANNELS, voiceChannelName } from "@/lib/voice";
import { useVoiceCall } from "@/lib/voice-call";
import { cn } from "@/lib/utils";

function CallControls({ compact }: { compact?: boolean }) {
  const voice = useVoiceCall();
  return (
    <div className="flex shrink-0 flex-wrap gap-2">
      <Button size="sm" variant={voice.micOff ? "secondary" : "outline"} aria-label={voice.micOff ? "Ligar microfone" : "Desligar microfone"} title={voice.micOff ? "Ligar microfone" : "Desligar microfone"} aria-pressed={voice.micOff} onClick={() => voice.setMicOff(!voice.micOff)}>{voice.micOff ? <MicOff /> : <Mic />}</Button>
      <Button size="sm" variant={voice.mutedAll ? "secondary" : "outline"} aria-label={voice.mutedAll ? "Ouvir todos" : "Mutar todos"} title={voice.mutedAll ? "Ouvir todos" : "Mutar todos"} aria-pressed={voice.mutedAll} onClick={() => voice.setMutedAll(!voice.mutedAll)}>{voice.mutedAll ? <VolumeX /> : <Volume2 />}{!compact && (voice.mutedAll ? "Ouvir todos" : "Mutar todos")}</Button>
      <Button size="sm" variant="destructive" aria-label="Sair da call" onClick={() => { void voice.leave(); }}><PhoneOff />{!compact && "Sair"}</Button>
    </div>
  );
}

export function CommunityVoice({ communityId, userId, isMember }: { communityId: string; userId: string; isMember: boolean }) {
  const voice = useVoiceCall();
  const here = voice.call?.communityId === communityId ? voice.call.channel : null;
  const [open, setOpen] = useState(here !== null);
  const members = useCommunityMembers(communityId);
  const overview = useQuery({ queryKey: ["voice-overview", communityId], queryFn: () => fetchVoiceOverview(communityId), enabled: isMember, refetchInterval: 5000 });
  const { leave } = voice;
  useEffect(() => { if (!isMember && here !== null) void leave(); }, [isMember, here, leave]);
  useEffect(() => { if (here !== null) setOpen(true); }, [here]);

  const author = (id: string): NonNullable<Author> => members.data?.find((m) => m.user_id === id)?.profile ?? { id, display_name: "Membro", avatar_url: null };
  const others = (overview.data ?? []).filter((p) => p.user_id !== userId);
  const total = new Set([...others.map((p) => p.user_id), ...(here !== null ? [userId] : [])]).size;

  return (
    <section aria-label="Calls de voz" className="shrink-0 border-b border-border bg-secondary/40 px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-w-0 items-center gap-2 text-sm font-semibold">
          <Headphones className="size-4 shrink-0 text-primary" />Calls de voz
          <span className="text-xs font-normal text-muted-foreground">· {total === 0 ? "ninguém em call" : `${total} em call`}</span>
          <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} />
        </button>
        {here !== null && <CallControls />}
      </div>
      {open && <ul className="mt-2 max-h-56 space-y-1.5 overflow-y-auto" aria-live="polite">
        {VOICE_CHANNELS.map((channel) => {
          const active = here === channel;
          const joining = voice.joining?.communityId === communityId && voice.joining.channel === channel;
          const people = active
            ? voice.participants.map((p) => ({ id: p.user_id, micOff: p.muted, connected: p.connected }))
            : others.filter((p) => p.channel === channel).map((p) => ({ id: p.user_id, micOff: p.muted, connected: true }));
          return <li key={channel} className={cn("rounded-md border border-border bg-card px-2.5 py-2", active && "border-primary")}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">{voiceChannelName(channel)}{people.length > 0 && <span className="ml-1.5 text-xs font-normal text-muted-foreground">{people.length} {people.length === 1 ? "pessoa" : "pessoas"}</span>}</span>
              {active ? <span className="text-xs font-semibold text-primary">Você está aqui</span>
                : <Button size="sm" variant="outline" disabled={!!voice.joining || !isMember} onClick={() => { void voice.join(communityId, channel); }}><Phone />{joining ? "Conectando…" : voice.call ? "Trocar para esta" : "Entrar"}</Button>}
            </div>
            {people.length > 0 && <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1.5">
              {people.map((p) => {
                const profile = author(p.id);
                const mine = p.id === userId;
                const silenced = active && !mine && (voice.mutedAll || voice.mutedUsers.has(p.id));
                return <div key={p.id} className="flex min-w-0 max-w-full items-center gap-1.5 text-xs">
                  <UserAvatar name={profile.display_name} path={profile.avatar_url} frame={profile.avatar_frame ?? null} className="size-6" />
                  <span className={cn("max-w-36 truncate", silenced && "opacity-50")}><MemberName profile={profile} />{mine && " (você)"}</span>
                  {p.micOff ? <MicOff aria-label="Microfone desligado" className="size-3 text-muted-foreground" /> : <Mic aria-label="Microfone ligado" className="size-3 text-primary" />}
                  {!p.connected && <span className="text-muted-foreground">Conectando…</span>}
                  {active && !mine && <button type="button" disabled={voice.mutedAll} aria-pressed={voice.mutedUsers.has(p.id)} aria-label={`${voice.mutedUsers.has(p.id) ? "Ouvir" : "Mutar"} ${profile.display_name}`} title={voice.mutedAll ? "Todos estão mutados" : voice.mutedUsers.has(p.id) ? "Ouvir" : "Mutar só para mim"} onClick={() => voice.toggleUser(p.id)} className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50">
                    {silenced ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
                  </button>}
                </div>;
              })}
            </div>}
          </li>;
        })}
      </ul>}
      {voice.blockedAudio && here !== null && <Button className="mt-2" variant="outline" size="sm" onClick={voice.retryAudio}><Volume2 />Ativar áudio</Button>}
      {voice.error && <p role="alert" className="mt-2 text-sm text-destructive">{voice.error}</p>}
    </section>
  );
}

/** Follows the member around the site while a call is on, except on that community's own chat. */
export function VoiceCallBar() {
  const voice = useVoiceCall();
  const path = useLocation({ select: (l) => l.pathname });
  const id = voice.call?.communityId;
  const community = useQuery({
    queryKey: ["voice-community-name", id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.from("communities").select("name").eq("id", id ?? "").maybeSingle();
      if (error) throw error;
      return data?.name ?? "Comunidade";
    },
  });
  if (!voice.call || path === `/comunidades/${voice.call.communityId}`) return null;
  return (
    <aside aria-label="Call em andamento" className="fixed inset-x-2 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md flex-wrap items-center justify-between gap-2 rounded-lg border border-primary bg-card px-3 py-2 shadow-lg md:bottom-4">
      <Link to="/comunidades/$communityId" params={{ communityId: voice.call.communityId }} className="flex min-w-0 items-center gap-2 text-sm">
        <Headphones className="size-4 shrink-0 text-primary" />
        <span className="min-w-0"><span className="block truncate font-semibold">{voiceChannelName(voice.call.channel)} · {community.data ?? "…"}</span><span className="block text-xs text-muted-foreground">{voice.participants.length} {voice.participants.length === 1 ? "pessoa" : "pessoas"} na call</span></span>
      </Link>
      <CallControls compact />
      {voice.blockedAudio && <Button variant="outline" size="sm" onClick={voice.retryAudio}><Volume2 />Ativar áudio</Button>}
    </aside>
  );
}
