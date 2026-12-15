import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { friendlyError } from "@/lib/errors";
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
      qc.invalidateQueries({ queryKey: ["community-invites"] });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });
}

export const membersLabel = (n: number) => `${n} ${n === 1 ? "membro" : "membros"}`;

/** Most letters each field of a community may have (the database enforces the same numbers). */
export const COMMUNITY_LIMITS = { name: 40, topic: 60, description: 300, rules: 2000 } as const;

/** Who may fix/delete messages, change the rules and remove members of one community. */
export function canManageCommunity(who: { staff: boolean; isCreator: boolean; communityRole: string | null | undefined }): boolean {
  return who.staff || who.isCreator || who.communityRole === "admin";
}

/** Only a site ADM, who created the community or an admin chosen for it pins messages (site moderators do not). */
export function canPinMessages(who: { siteAdmin: boolean; isCreator: boolean; communityRole: string | null | undefined }): boolean {
  return who.siteAdmin || who.isCreator || who.communityRole === "admin";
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
        .select("user_id, role, joined_at, profile:profiles!community_members_user_id_fkey(id, display_name, avatar_url, avatar_frame, thought, name_color, name_color_2, name_font)")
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

/** Communities the signed-in member silenced: no on-screen alert and no unread count for them. */
export function useMutedCommunityIds(): string[] {
  const { data: me } = useMe();
  const { data } = useQuery({
    queryKey: ["muted-communities", me?.id],
    enabled: !!me,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("community_reads")
        .select("community_id")
        .eq("user_id", me!.id)
        .eq("muted", true)
        .limit(1000);
      if (error) throw error;
      return data.map((r) => r.community_id);
    },
  });
  return data ?? [];
}

/** Silence a community, or turn its alerts back on. */
export function useMuteCommunity() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { communityId: string; muted: boolean }) => {
      if (!me) return;
      const { error } = await supabase
        .from("community_reads")
        .upsert({ user_id: me.id, community_id: v.communityId, muted: v.muted });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      toast.success(v.muted ? "Comunidade silenciada. Ela não avisa mais de mensagens novas." : "Avisos da comunidade ligados de novo.");
      qc.invalidateQueries({ queryKey: ["muted-communities"] });
      qc.invalidateQueries({ queryKey: ["unread"] });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });
}

/** Whether a new chat message should pop an on-screen alert for this member. */
export function wantsChatAlert(v: { communityId: string; joined: readonly string[]; muted: readonly string[]; alertsOff: boolean; openPath: string }): boolean {
  if (!v.joined.includes(v.communityId)) return false;
  if (v.alertsOff || v.muted.includes(v.communityId)) return false;
  return v.openPath !== `/comunidades/${v.communityId}`;
}

/** Invitations the signed-in member received and has not answered yet. */
export function useMyInvites() {
  const { data: me } = useMe();
  return useQuery({
    queryKey: ["community-invites", "mine", me?.id],
    enabled: !!me,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("community_invites")
        .select("community_id, created_at, community:communities(id, name, image_url), inviter:profiles!community_invites_invited_by_fkey(id, display_name)")
        .eq("user_id", me!.id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });
}

/** Say no to an invitation. Accepting is simply joining: the database clears the invitation. */
export function useDeclineInvite() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (communityId: string) => {
      if (!me) return;
      const { error } = await supabase.from("community_invites").delete().eq("community_id", communityId).eq("user_id", me.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["community-invites"] }),
    onError: (e) => toast.error(friendlyError(e)),
  });
}

/** Invite an approved member to a community the signed-in member takes part in (the database checks it all). */
export function useInviteToCommunity(communityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase.rpc("invite_to_community", { _community: communityId, _user: userId });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Convite enviado.");
      qc.invalidateQueries({ queryKey: ["community-invites"] });
    },
    onError: (e) => {
      toast.error(friendlyError(e));
      qc.invalidateQueries({ queryKey: ["community-invites"] });
    },
  });
}
