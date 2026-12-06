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
      qc.invalidateQueries({ queryKey: ["community-members", v.communityId] });
    },
    onError: (e) => toast.error(e.message),
  });
}

export const membersLabel = (n: number) => `${n} ${n === 1 ? "membro" : "membros"}`;

/** Most letters each field of a community may have (the database enforces the same numbers). */
export const COMMUNITY_LIMITS = { name: 40, topic: 60, description: 300, rules: 2000 } as const;

/** Who may fix/delete messages, change the rules and remove members of one community. */
export function canManageCommunity(who: { staff: boolean; isCreator: boolean; communityRole: string | null | undefined }): boolean {
  return who.staff || who.isCreator || who.communityRole === "admin";
}

/** Only who created the community (or the site staff) chooses its admins. */
export const canChooseCommunityAdmins = (who: { staff: boolean; isCreator: boolean }) => who.staff || who.isCreator;

/** Everyone who joined a community, with their role there and their profile status. */
export function useCommunityMembers(communityId: string) {
  return useQuery({
    queryKey: ["community-members", communityId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("community_members")
        .select("user_id, role, joined_at, profile:profiles!community_members_user_id_fkey(id, display_name, avatar_url, thought)")
        .eq("community_id", communityId)
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });
}

type Listed = { user_id: string; role: string; profile: { display_name: string } | null };
/** Member list order: who is online first, then the creator and admins, then by name. */
export function sortMembers<T extends Listed>(members: readonly T[], online: ReadonlySet<string>, creatorId: string | null | undefined): T[] {
  const rank = (m: T) => (online.has(m.user_id) ? 0 : 3) + (m.user_id === creatorId ? 0 : m.role === "admin" ? 1 : 2);
  return [...members].sort(
    (a, b) => rank(a) - rank(b) || (a.profile?.display_name ?? "").localeCompare(b.profile?.display_name ?? "", "pt-BR"),
  );
}
