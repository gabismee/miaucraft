import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, useLocation, useNavigate, type LinkProps } from "@tanstack/react-router";
import { CalendarDays, ChevronDown, LayoutGrid, UserRound, type LucideIcon, Hourglass, Images, Megaphone, Store, LifeBuoy, LogOut, Settings, MessagesSquare, Newspaper, Shield, ShieldAlert, Users } from "lucide-react";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import logo from "@/assets/smiaup-logo.png.asset.json";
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
import { useMyCommunityIds } from "@/lib/communities";
import { useBlockedIds, useMe } from "@/lib/me";
import { canManageMembers, canModerate } from "@/lib/permissions";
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
        if (quietRef.current || window.location.pathname === `/comunidades/${msg.community_id}`) return;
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
  const approved = me?.profile?.status === "approved";
  useMessageNotifications(me?.id, approved, !!me?.profile?.muted_notifications.includes("chat"));
  const unread = useUnread();
  const totalUnread = Object.values(unread).reduce((a, b) => a + b, 0);
  // ADMs see how many people are waiting to be accepted.
  const isAdmin = approved && !!me && canManageMembers(me.role);
  const pending = useQuery({
    queryKey: ["pending-count"],
    enabled: isAdmin,
    refetchInterval: 30_000,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending");
      if (error) throw error;
      return count ?? 0;
    },
  });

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
    const info = STATUS_TEXT[me.profile?.status ?? "pending"] ?? STATUS_TEXT["pending"]!;
    const Icon = me.profile?.status === "pending" || !me.profile ? Hourglass : ShieldAlert;
    return (
      <main className="bg-blocks flex min-h-screen items-center justify-center px-4">
        <div className="w-full max-w-md rounded-sm border-2 border-border bg-card p-8 text-center shadow-block">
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

  const name = me.profile?.display_name ?? "Jogador";
  const links: NavLink[] = [
    { to: "/feed", label: "Publicações", icon: Newspaper },
    { to: "/forum", label: "Fórum", icon: MessagesSquare },
    { to: "/comunidades", label: "Comunidades", icon: Users, badge: totalUnread, badgeLabel: "mensagens não lidas" },
    { to: "/eventos", label: "Eventos", icon: CalendarDays },
    { to: "/mercado", label: "Mercado", icon: Store },
  ];
  const more: NavLink[] = [
    { to: "/avisos", label: "Avisos", icon: Megaphone },
    { to: "/galeria", label: "Galeria", icon: Images },
    { to: "/suporte", label: "Suporte", icon: LifeBuoy },
  ];
  const admin: NavLink | null = canModerate(me.role)
    ? { to: "/admin", label: "Administração", icon: Shield, badge: pending.data ?? 0, badgeLabel: "pedidos de entrada" }
    : null;
  const pill =
    "flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-sm font-bold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";
  const activePill = { className: "!bg-primary !text-primary-foreground shadow-block-sm" };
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
      <header className="sticky top-0 z-30 border-b-2 border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-2.5">
          <Link to="/feed" className="flex shrink-0 items-center gap-2 font-display text-2xl font-bold text-primary">
            <img src={logo.url} alt="" className="size-10 rounded-full border-2 border-border object-cover" />
            SmiauP
          </Link>
          <div className="ml-auto flex items-center gap-2">
            {admin && (
              <Link to={admin.to} className={cn(pill, "border-2 border-border")} activeProps={activePill}>
                <admin.icon className="size-4" />
                <span className="hidden sm:inline">{admin.label}</span>
                {badge(admin)}
              </Link>
            )}
            <NotificationBell userId={me.id} />
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Menu da conta"
                className="flex items-center gap-2 rounded-full border-2 border-border bg-background py-1 pr-2 pl-1 hover:border-primary"
              >
                <UserAvatar name={name} path={me.profile?.avatar_url ?? null} className="size-8 rounded-full" />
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
        <nav
          aria-label="Menu principal"
          className="mx-auto flex max-w-5xl items-center gap-1 overflow-x-auto border-t-2 border-dashed border-border px-3 py-2"
        >
          {links.map((l) => (
            <Link key={l.to} to={l.to} className={pill} activeProps={activePill}>
              <l.icon className="size-4" />
              {l.label}
              {badge(l)}
            </Link>
          ))}
          <DropdownMenu>
            <DropdownMenuTrigger className={cn(pill, more.some((l) => path.startsWith(l.to)) && activePill.className)}>
              <LayoutGrid className="size-4" /> Mais <ChevronDown className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-44">
              {more.map((l) => (
                <DropdownMenuItem key={l.to} asChild>
                  <Link to={l.to}>
                    <l.icon /> {l.label}
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">
        <AnnouncementBanner />
        <Outlet />
      </main>
    </div>
  );
}
