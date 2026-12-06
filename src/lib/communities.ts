import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "./me";

/** IDs of the communities the signed-in member has joined. */
export function useMyCommunityIds() {
  const { data: me } = useMe();
  const { data } = useQuery({
    queryKey: ["my-communities", me?.id],
    enabled: !!me,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("community_members")
        .select("community_id")
        .eq("user_id", me!.id)
        .limit(1000);
      if (error) throw error;
      return data.map((r) => r.community_id);
    },
  });
  return data;
}

/** Join or leave a community. */
export function useMembership() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { communityId: string; join: boolean }) => {
      if (!me) return;
      const { error } = v.join
        ? await supabase.from("community_members").insert({ community_id: v.communityId, user_id: me.id })
        : await supabase.from("community_members").delete().eq("community_id", v.communityId).eq("user_id", me.id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      toast.success(v.join ? "Você entrou na comunidade!" : "Você saiu da comunidade.");
      qc.invalidateQueries({ queryKey: ["my-communities"] });
      qc.invalidateQueries({ queryKey: ["communities"] });
      qc.invalidateQueries({ queryKey: ["community", v.communityId] });
      qc.invalidateQueries({ queryKey: ["unread"] });
    },
    onError: (e) => toast.error(e.message),
  });
}

export const membersLabel = (n: number) => `${n} ${n === 1 ? "membro" : "membros"}`;
