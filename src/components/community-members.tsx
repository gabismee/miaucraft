import { MemberName } from "@/components/member-name";
import { Loading } from "@/components/loading";
import { friendlyError } from "@/lib/errors";
import { confirmAction } from "@/components/confirm";
import { AdminCrown } from "@/components/role-badge";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, MoreVertical, ShieldCheck, ShieldOff, UserMinus, UserPlus, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { canChooseCommunityAdmins, canManageCommunity, sortMembers, useCommunityMembers, useInviteToCommunity } from "@/lib/communities";
import { useBlockedIds, useMe } from "@/lib/me";
import { useMemberDirectory } from "@/lib/members";
import { canModerate } from "@/lib/permissions";
import { useOnlineIds } from "@/lib/presence";
import { cn } from "@/lib/utils";

/** Who is in a community: online or offline, their status, and what can be done with each person. */
export function CommunityMembers({
  open,
  onOpenChange,
  communityId,
  communityName,
  creatorId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  communityId: string;
  communityName: string;
  creatorId: string | null;
}) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const online = useOnlineIds();
  const members = useCommunityMembers(communityId);
  // People join and leave while the chat stays open: read the list again each time it is shown.
  const refetchMembers = members.refetch;
  useEffect(() => {
    if (open) void refetchMembers();
  }, [open, refetchMembers]);
  const list = sortMembers(members.data ?? [], online, creatorId);

  // Inviting: any member of the community can call approved members who are not in it yet.
  const [inviting, setInviting] = useState(false);
  const [term, setTerm] = useState("");
  useEffect(() => {
    if (!open) {
      setInviting(false);
      setTerm("");
    }
  }, [open]);
  const directory = useMemberDirectory();
  const blocked = useBlockedIds();
  const invite = useInviteToCommunity(communityId);
  const invited = useQuery({
    queryKey: ["community-invites", communityId],
    enabled: open && inviting,
    queryFn: async () => {
      const { data, error } = await supabase.from("community_invites").select("user_id").eq("community_id", communityId).limit(1000);
      if (error) throw error;
      return data.map((r) => r.user_id);
    },
  });
  const iAmMember = !!me && list.some((m) => m.user_id === me.id);
  const memberIds = new Set(list.map((m) => m.user_id));
  const wanted = term.trim().toLowerCase();
  const candidates = directory
    .filter((p) => !memberIds.has(p.id) && !blocked.includes(p.id) && (!wanted || p.display_name.toLowerCase().includes(wanted)))
    .slice(0, 40);
  const onlineCount = list.filter((m) => online.has(m.user_id)).length;

  const who = {
    staff: !!me && canModerate(me.role),
    isCreator: !!me && me.id === creatorId,
    communityRole: list.find((m) => m.user_id === me?.id)?.role,
  };
  const manages = canManageCommunity(who);
  const choosesAdmins = canChooseCommunityAdmins(who);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["community-members", communityId] });
    qc.invalidateQueries({ queryKey: ["community", communityId] });
    qc.invalidateQueries({ queryKey: ["communities"] });
  };
  const onError = (e: Error) => toast.error(friendlyError(e));

  const setAdmin = useMutation({
    mutationFn: async (v: { userId: string; admin: boolean }) => {
      const { error } = await supabase.rpc("set_community_admin", { _community: communityId, _user: v.userId, _admin: v.admin });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      toast.success(v.admin ? "Agora é ADM desta comunidade." : "Não é mais ADM desta comunidade.");
      refresh();
    },
    onError,
  });

  const remove = useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase.rpc("remove_community_member", { _community: communityId, _user: userId });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Pessoa expulsa da comunidade.");
      refresh();
    },
    onError,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Membros de {communityName}</DialogTitle>
          <DialogDescription>
            {list.length} {list.length === 1 ? "membro" : "membros"} · {onlineCount} online agora
          </DialogDescription>
        </DialogHeader>
        {iAmMember && !inviting && (
          <Button variant="outline" onClick={() => setInviting(true)}>
            <UserPlus /> Convidar membros
          </Button>
        )}
        {inviting && (
          <div className="space-y-3">
            <Button variant="ghost" size="sm" onClick={() => setInviting(false)}>
              <ArrowLeft /> Voltar aos membros
            </Button>
            <Input
              type="search"
              autoFocus
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="Procurar pelo nick…"
              aria-label="Procurar pessoa para convidar"
              maxLength={40}
            />
            {candidates.length === 0 && (
              <p className="py-4 text-center text-sm text-muted-foreground">
                {wanted ? "Ninguém encontrado com esse nick." : "Todo mundo já está nesta comunidade."}
              </p>
            )}
            <ul className="space-y-1">
              {candidates.map((p) => {
                const sent = !!invited.data?.includes(p.id);
                return (
                  <li key={p.id} className="flex items-center gap-3 rounded-md p-2">
                    <UserAvatar name={p.display_name} path={p.avatar_url} frame={p.avatar_frame} className="size-9 rounded-full" />
                    <MemberName profile={p} className="min-w-0 flex-1 truncate text-sm font-bold" />
                    <Button
                      size="sm"
                      variant={sent ? "outline" : "default"}
                      disabled={sent || invite.isPending}
                      aria-label={sent ? `${p.display_name} já foi convidado` : `Convidar ${p.display_name}`}
                      onClick={() => invite.mutate(p.id)}
                    >
                      {sent ? "Convidado" : "Convidar"}
                    </Button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {members.isLoading && <Loading />}
        <ul className={cn("space-y-1", inviting && "hidden")}>
          {list.map((m) => {
            const name = m.profile?.display_name ?? "Jogador";
            const isOnline = online.has(m.user_id);
            const isCreator = m.user_id === creatorId;
            const isAdmin = m.role === "admin";
            const isMe = m.user_id === me?.id;
            const canRemove = manages && !isMe && !isCreator && (choosesAdmins || !isAdmin);
            return (
              <li key={m.user_id}>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    aria-label={`Opções de ${name}`}
                    className="flex w-full items-center gap-3 rounded-md p-2 text-left hover:bg-muted"
                  >
                    <span className="relative shrink-0">
                      <UserAvatar name={name} path={m.profile?.avatar_url ?? null} frame={m.profile?.avatar_frame ?? null} className={cn("size-10 rounded-full", !isOnline && "opacity-60")} />
                      <span
                        className={cn(
                          "absolute right-0 bottom-0 size-3 rounded-full border-2 border-background",
                          isOnline ? "bg-online" : "bg-muted-foreground",
                        )}
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <MemberName profile={m.profile} className="truncate text-sm font-bold" />
                        <AdminCrown userId={m.user_id} />
                        {isCreator && <span className="rounded-full bg-gold px-2 text-[11px] font-bold text-gold-foreground">Criou</span>}
                        {isAdmin && !isCreator && (
                          <span className="rounded-full bg-primary px-2 text-[11px] font-bold text-primary-foreground">ADM</span>
                        )}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {isOnline ? "Online" : "Offline"}
                        {m.profile?.thought ? ` · ${m.profile.thought}` : ""}
                      </span>
                    </span>
                    <MoreVertical className="size-4 shrink-0 text-muted-foreground" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-60">
                    <DropdownMenuItem asChild>
                      <Link to="/membro/$userId" params={{ userId: m.user_id }}>
                        <UserRound /> Ver perfil
                      </Link>
                    </DropdownMenuItem>
                    {choosesAdmins && !isCreator && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onSelect={() => setAdmin.mutate({ userId: m.user_id, admin: !isAdmin })}>
                          {isAdmin ? <ShieldOff /> : <ShieldCheck />}
                          {isAdmin ? "Tirar de ADM da comunidade" : "Colocar como ADM da comunidade"}
                        </DropdownMenuItem>
                      </>
                    )}
                    {canRemove && (
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onSelect={() => {
                          void confirmAction(`Expulsar ${name} desta comunidade?`).then((ok) => { if (ok) remove.mutate(m.user_id); });
                        }}
                      >
                        <UserMinus /> Expulsar da comunidade
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
