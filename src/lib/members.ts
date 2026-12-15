import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Approved members (id, name, photo) — used to mark people with @ and to name who is typing. */
export function useMemberDirectory() {
  const { data } = useQuery({
    queryKey: ["member-directory"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font")
        .eq("status", "approved")
        .order("display_name")
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });
  return data ?? [];
}
