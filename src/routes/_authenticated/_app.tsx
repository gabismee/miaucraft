import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, useLocation, useNavigate, type LinkProps } from "@tanstack/react-router";
import { ChevronDown, UserRound, type LucideIcon, Hourglass, Images, Megaphone, ClipboardList, Headset, LogOut, Settings, MessagesSquare, Newspaper, Shield, ShieldAlert, Users } from "lucide-react";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import logo from "@/assets/smiaup-logo.png.asset.json";
import { VoiceCallBar } from "@/components/community-voice";
import { AnnouncementBanner } from "@/components/announcement-banner";
import { NotificationBell } from "@/components/notification-bell";
import { RoleBadge } from "@/components/role-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { useAdminInbox } from "@/lib/admin-inbox";
import { useMutedCommunityIds, useMyCommunityIds, wantsChatAlert } from "@/lib/communities";
import { friendlyError } from "@/lib/errors";
import { entryScreen, useBlockedIds, useMe } from "@/lib/me";
import { canModerate } from "@/lib/permissions";
import { OnlineProvider } from "@/lib/presence";
import { VoiceCallProvider } from "@/lib/voice-call";
import { useUnread } from "@/lib/unread";
import { cn } from "@/lib/utils";

type NavLink = { to: NonNullable<LinkProps["to"]>; label: string; icon: LucideIcon; badge?: number; badgeLabel?: string };

export const Route = createFileRoute("/_authenticated/_app")({
  component: AppShell,
});

/** Toast + refresh the unread badges whenever someone else writes in any community. */
function useMessageNotifications(myId: string | undefined, enabled: boolean, quiet: boolean) {
  const queryClient = useQueryClient();
  const blocked = useBlockedIds();
  const blockedRef = useRef(blocked);
  blockedRef.current = blocked;
  // Only communities the member joined notify.
  const joined = useMyCommunityIds();
  const joinedRef = useRef(joined);
  joinedRef.current = joined;
  // Silenced communities stay quiet.
  const muted = useMutedCommunityIds();
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  // Members can turn the on-screen chat alert off in Configurações.
  const quietRef = useRef(quiet);
  quietRef.current = quiet;

  useEffect(() => {
    if (!myId || !enabled) return;
    const channel = supabase
      .channel(`notify-${myId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, async (payload) => {
        const msg = payload.new as { author_id: string; community_id: string };
        if (msg.author_id === myId || blockedRef.current.includes(msg.author_id)) return;
        if (!joinedRef.current?.includes(msg.community_id)) return;
        queryClient.invalidateQueries({ queryKey: ["unread"] });
        const alert = wantsChatAlert({
          communityId: msg.community_id,
          joined: joinedRef.current ?? [],
          muted: mutedRef.current,
          alertsOff: quietRef.current,
          openPath: window.location.pathname,
        });
        if (!alert) return;
        const { data } = await supabase.from("communities").select("name").eq("id", msg.community_id).maybeSingle();
        toast(`Nova mensagem em ${data?.name ?? "uma comunidade"}`, { id: `msg-${msg.community_id}` });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [myId, enabled, queryClient]);
}

const STATUS_TEXT: Record<string, { title: string; text: string }> = {
  pending: {
    title: "Aguardando aprovação",
    text: "Seu cadastro foi recebido. Assim que um ADM aprovar, você terá acesso a tudo.",
  },
  rejected: { title: "Cadastro recusado", text: "A administração não aprovou a sua entrada na comunidade." },
  banned: { title: "Conta bloqueada", text: "Sua conta foi bloqueada pela administração." },
};

function AppShell() {
  const { data: me, isLoading } = useMe();
  const navigate = useNavigate();
  const path = useLocation({ select: (l) => l.pathname });
  const queryClient = useQueryClient();
  const screen = entryScreen(me?.profile);
  const approved = screen !== "waiting";
  // Whoever is waiting sees the approval arrive without reloading the page.
  const waitingForAdm = !!me && (me.profile?.status ?? "pending") === "pending";
  useEffect(() => {
    if (!waitingForAdm) return;
    const timer = window.setInterval(() => void queryClient.invalidateQueries({ queryKey: ["me"] }), 8000);
    return () => window.clearInterval(timer);
  }, [waitingForAdm, queryClient]);
  const enter = useMutation({
    mutationFn: async () => {
      if (!me) return;
      const { error } = await supabase.from("profiles").update({ welcomed_at: new Date().toISOString() }).eq("id", me.id);
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ["me"] });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });
  useMessageNotifications(me?.id, approved, !!me?.profile?.muted_notifications.includes("chat"));
  const unread = useUnread();
  const totalUnread = Object.values(unread).reduce((a, b) => a + b, 0);
  const inbox = useAdminInbox();
  const attention = inbox.data ? inbox.data.members + inbox.data.reports + inbox.data.tickets : 0;

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  if (isLoading || !me) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Carregando…</div>;
  }

  if (!approved) {
    const info = STATUS_TEXT[me.profile?.status ?? "pending"] ?? { title: "Aguardando aprovação", text: "Seu pedido aguarda a administração." };
    const Icon = me.profile?.status === "pending" || !me.profile ? Hourglass : ShieldAlert;
    return (
      <main className="bg-blocks flex min-h-screen items-center justify-center px-4">
        <div className="w-full max-w-md rounded-sm border border-border bg-card p-8 text-center shadow-block">
          <Icon className="mx-auto size-10 text-gold" />
          <h1 className="mt-4 text-2xl font-semibold">{info.title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{info.text}</p>
          <Button variant="outline" className="mt-6" onClick={signOut}>
            <LogOut /> Sair
          </Button>
        </div>
      </main>
    );
  }

  if (screen === "welcome") {
    return (
      <main className="bg-blocks flex min-h-screen items-center justify-center px-4">
        <div className="w-full max-w-md rounded-sm border border-border bg-card p-8 text-center shadow-block">
          <img src={logo.url} alt="" className="mx-auto size-20 rounded-full border border-border object-cover" />
          <h1 className="mt-5 text-2xl font-semibold">Um ADM aprovou a sua entrada!</h1>
          <p className="mt-2 text-lg text-muted-foreground">Aproveite o app!</p>
          <Button size="lg" className="mt-6 w-full" disabled={enter.isPending} onClick={() => enter.mutate()}>
            Vamos lá!
          </Button>
        </div>
      </main>
    );
  }

  const name = me.profile?.display_name ?? "Jogador";
  const links: NavLink[] = [
    { to: "/feed", label: "Posts", icon: Newspaper },
    { to: "/forum", label: "Fórum", icon: MessagesSquare },
    { to: "/comunidades", label: "Comunidades", icon: Users, badge: totalUnread, badgeLabel: "mensagens não lidas" },
    { to: "/mural", label: "Mural", icon: ClipboardList },
    { to: "/avisos", label: "Avisos", icon: Megaphone },
    { to: "/galeria", label: "Galeria", icon: Images },
    { to: "/suporte", label: "Suporte", icon: Headset },
  ];
  const admin: NavLink | null = canModerate(me.role)
    ? { to: "/admin", label: "Administração", icon: Shield, badge: attention, badgeLabel: "pendências" }
    : null;
  const pill =
    "flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-sm font-bold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";
  const activePill = { className: "max-md:!text-primary md:!bg-primary md:!text-primary-foreground md:shadow-block-sm" };
  const badge = (l: NavLink) =>
    l.badge ? (
      <span
        aria-label={`${l.badge} ${l.badgeLabel ?? ""}`}
        className="rounded-full bg-gold px-1.5 text-xs font-bold text-gold-foreground"
      >
        {l.badge > 99 ? "99+" : l.badge}
      </span>
    ) : null;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-2.5">
          <Link to="/feed" className="flex shrink-0 items-center gap-2 font-display text-xl font-bold text-foreground sm:text-2xl">
            <img src={logo.url} alt="" className="size-10 rounded-full border border-border object-cover" />
            MiauCraft
          </Link>
          <div className="ml-auto flex items-center gap-2">
            {admin && (
              <Link to={admin.to} aria-label="Administração" title="Administração" className={cn(pill, "border border-border px-2 sm:px-3")} activeProps={activePill}>
                <admin.icon className="size-4" />
                <span className="hidden sm:inline">{admin.label}</span>
                {badge(admin)}
              </Link>
            )}
            <NotificationBell userId={me.id} />
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Menu da conta"
                className="flex items-center gap-2 rounded-full border border-border bg-background py-1 pr-2 pl-1 hover:border-primary"
              >
                <UserAvatar name={name} path={me.profile?.avatar_url ?? null} frame={me.profile?.avatar_frame ?? null} className="size-8 rounded-full" />
                <span className="hidden max-w-40 items-center gap-1 truncate text-sm font-bold sm:flex">
                  {name} <RoleBadge role={me.role} />
                </span>
                <ChevronDown className="size-4 text-muted-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem asChild>
                  <Link to="/perfil">
                    <UserRound /> Meu perfil
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/configuracoes">
                    <Settings /> Configurações
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={signOut}>
                  <LogOut /> Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        {/* Phones: a thumb-reach bar at the bottom with every section; wider screens: a row under the logo. */}
        <nav
          aria-label="Menu principal"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:static md:mx-auto md:max-w-5xl md:bg-transparent md:px-3 md:py-2"
        >
          <div className="flex items-stretch px-1 md:flex-wrap md:gap-1 md:px-0">
            {links.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                className={cn(
                  "flex min-w-0 flex-auto flex-col items-center justify-center gap-0.5 rounded-md px-0.5 py-2 text-[10px] font-semibold text-muted-foreground transition-colors hover:text-foreground md:flex-none md:flex-row md:gap-2 md:px-3 md:text-sm md:hover:bg-muted",
                  l.to === "/feed" && (path.startsWith("/quizzes") || path.startsWith("/wiki")) && activePill.className,
                )}
                activeProps={activePill}
              >
                <span className="flex items-center gap-1">
                  <l.icon className="size-5 md:size-4" />
                  {badge(l)}
                </span>
                <span className="max-w-full truncate">{l.label}</span>
              </Link>
            ))}
          </div>
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 pt-6 pb-24 md:pb-6">
        <AnnouncementBanner />
        <OnlineProvider myId={me.id}>
          <VoiceCallProvider userId={me.id}>
            <Outlet />
            <VoiceCallBar />
          </VoiceCallProvider>
        </OnlineProvider>
      </main>
    </div>
  );
}
