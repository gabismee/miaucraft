import { useQuery } from "@tanstack/react-query";
import { Crown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ROLE_LABEL, type Role } from "@/lib/permissions";
import { cn } from "@/lib/utils";

/** ADMs are shown with a crown instead of the word "ADM". */
export function CrownIcon({ className }: { className?: string }) {
  return (
    <span title="ADM" className="inline-flex shrink-0 align-middle">
      <Crown aria-hidden className={cn("size-4 fill-gold text-gold", className)} />
      <span className="sr-only">ADM</span>
    </span>
  );
}

export function RoleBadge({ role, className }: { role: Role; className?: string }) {
  if (role === "admin") return <CrownIcon {...(className ? { className } : {})} />;
  return <span className={cn("text-xs font-bold text-gold", className)}>{ROLE_LABEL[role]}</span>;
}

function useAdminIds() {
  const { data } = useQuery({
    queryKey: ["admin-ids"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("user_id").eq("role", "admin").limit(200);
      if (error) throw error;
      return data.map((r) => r.user_id);
    },
  });
  return data ?? [];
}

/** Crown next to a member's name when that member is an ADM. */
export function AdminCrown({ userId }: { userId: string | undefined }) {
  const admins = useAdminIds();
  return userId && admins.includes(userId) ? <CrownIcon className="size-3.5" /> : null;
}
