import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { topRole } from "./permissions";

export const meQuery = queryOptions({
  queryKey: ["me"],
  queryFn: async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;
    const [profile, roles] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", user.id),
    ]);
    return {
      id: user.id,
      email: user.email ?? "",
      profile: profile.data,
      role: topRole((roles.data ?? []).map((r) => r.role)),
    };
  },
});

/** What a signed-in person sees: the waiting screen, the "an ADM approved you" notice, or the site. */
export function entryScreen(
  profile: { status: string; welcomed_at: string | null } | null | undefined,
): "waiting" | "welcome" | "app" {
  if (profile?.status !== "approved") return "waiting";
  return profile.welcomed_at ? "app" : "welcome";
}

export function useMe() {
  return useQuery(meQuery);
}

/** IDs of people the signed-in member has blocked. */
export function useBlockedIds() {
  const { data } = useQuery({
    queryKey: ["blocks"],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_blocks").select("blocked_id").limit(1000);
      if (error) throw error;
      return data.map((b) => b.blocked_id);
    },
  });
  return data ?? [];
}
