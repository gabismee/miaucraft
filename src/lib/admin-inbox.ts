import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/me";
import { canManageMembers, canModerate } from "@/lib/permissions";

export function useAdminInbox() {
  const { data: me } = useMe();
  const admin = !!me && canManageMembers(me.role);
  return useQuery({
    queryKey: ["admin-inbox", me?.id, admin],
    enabled: !!me && me.profile?.status === "approved" && canModerate(me.role),
    refetchInterval: 30_000,
    queryFn: async () => {
      const [members, reports, tickets] = await Promise.all([
        admin ? supabase.from("profiles").select("id", { count: "exact", head: true }).eq("status", "pending") : Promise.resolve({ count: 0, error: null }),
        supabase.from("message_reports").select("id", { count: "exact", head: true }).eq("status", "pendente"),
        admin ? supabase.from("support_tickets").select("id", { count: "exact", head: true }).in("status", ["aberto", "em_andamento"]) : supabase.rpc("get_support_tickets", { _mine: false }).then(({ data, error }) => ({ count: data?.filter((ticket) => ticket.status !== "resolvido").length ?? 0, error })),
      ]);
      for (const result of [members, reports, tickets]) if (result.error) throw result.error;
      return { members: members.count ?? 0, reports: reports.count ?? 0, tickets: tickets.count ?? 0 };
    },
  });
}