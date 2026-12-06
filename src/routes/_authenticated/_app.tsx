import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { Hourglass, LogOut, ShieldAlert } from "lucide-react";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { useBlockedIds, useMe } from "@/lib/me";
import { canManageMembers, canModerate, ROLE_LABEL } from "@/lib/permissions";
import { useUnread } from "@/lib/unread";

export const Route = createFileRoute("/_authenticated/_app")({
  component: AppShell,
});

/** Toast + refresh the unread badges whenever someone else writes in any community. */
function useMessageNotifications(myId: string | undefined, enabled: boolean) {
  const queryClient = useQueryClient();
  const blocked = useBlockedIds();
  const blockedRef = useRef(blocked);
  blockedRef.current = blocked;

  useEffect(() => {
    if (!myId || !enabled) return;
    const channel = supabase
      .channel(`notify-${myId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, async (payload) => {
        const msg = payload.new as { author_id: string; community_id: string };
        if (msg.author_id === myId || blockedRef.current.includes(msg.author_id)) return;
        queryClient.invalidateQueries({ queryKey: ["unread"] });
        if (window.location.pathname === `/comunidades/${msg.community_id}`) return;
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
  const queryClient = useQueryClient();
  const approved = me?.profile?.status === "approved";
  useMessageNotifications(me?.id, approved);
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

  const name = me.profile?.display_name ?? "Jogador";
  const links = [
    { to: "/feed", label: "Publicações" },
    { to: "/forum", label: "Fórum" },
    { to: "/comunidades", label: "Comunidades", badge: totalUnread },
    { to: "/suporte", label: "Suporte" },
    ...(canModerate(me.role) ? [{ to: "/admin", label: "Administração", badge: pending.data ?? 0 }] : []),
  ] as const;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-2">
          <Link to="/feed" className="font-display text-2xl font-bold text-primary">
            SmiauP
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <Link to="/perfil" className="flex items-center gap-2 rounded-sm px-2 py-1 hover:bg-muted">
              <UserAvatar name={name} path={me.profile?.avatar_url ?? null} className="size-8" />
              <span className="hidden text-sm sm:block">
                <span className="font-semibold">{name}</span>{" "}
                <span className="text-xs text-gold">{ROLE_LABEL[me.role]}</span>
              </span>
            </Link>
            <Button variant="ghost" size="icon" onClick={signOut} aria-label="Sair">
              <LogOut />
            </Button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-3 pb-2">
          {links.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className="flex shrink-0 items-center gap-2 rounded-sm px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              activeProps={{ className: "bg-muted text-foreground shadow-block-sm" }}
            >
              {l.label}
              {"badge" in l && l.badge > 0 ? (
                <span
                  aria-label={`${l.badge} ${l.to === "/admin" ? "pedidos de entrada" : "mensagens não lidas"}`}
                  className="rounded-sm bg-destructive px-1.5 text-xs font-bold text-destructive-foreground"
                >
                  {l.badge > 99 ? "99+" : l.badge}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
