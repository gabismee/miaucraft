import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Unread chat messages per community for the signed-in member. */
export function useUnread() {
  const { data } = useQuery({
    queryKey: ["unread"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("unread_counts");
      if (error) throw error;
      return Object.fromEntries(data.map((r) => [r.community_id, Number(r.unread)])) as Record<string, number>;
    },
  });
  return data ?? {};
}
