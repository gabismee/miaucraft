import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { timeAgo, UserAvatar } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

const TEXT: Record<string, string> = {
  like: "curtiu seu post",
  comment: "comentou no seu post",
  repost: "republicou seu post",
  follow: "começou a seguir você",
  mention: "marcou você em um chat",
  wall: "deixou um recado no seu perfil",
  wall_reply: "respondeu o seu recado",
  announcement: "publicou um aviso",
  invite: "convidou você para uma comunidade",
};

/** Bell with likes, comments, reposts and new followers for the signed-in member. */
export function NotificationBell({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);

  const list = useQuery({
    queryKey: ["notifications", userId],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("id, kind, post_id, community_id, profile_id, read_at, created_at, actor:profiles!notifications_actor_id_fkey(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data;
    },
  });
  const unread = list.data?.filter((n) => !n.read_at).length ?? 0;

  // Closing the list marks everything as seen.
  async function onOpenChange(next: boolean) {
    setOpen(next);
    if (next || unread === 0) return;
    await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", userId)
      .is("read_at", null);
    qc.invalidateQueries({ queryKey: ["notifications"] });
  }

  const row = "flex items-start gap-3 rounded-sm p-2 text-sm hover:bg-muted";

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button
          aria-label={unread > 0 ? `Notificações: ${unread} novas` : "Notificações"}
          className="relative flex size-10 items-center justify-center rounded-full border border-border bg-background hover:border-primary"
        >
          <Bell className="size-5" />
          {unread > 0 && (
            <span className="absolute -top-1 -right-1 min-w-5 rounded-full bg-primary px-1 text-center text-xs font-bold text-primary-foreground">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-2">
        <p className="px-2 pt-1 pb-2 font-display text-lg font-bold">Notificações</p>
        <ul className="max-h-96 space-y-1 overflow-y-auto">
          {list.data?.length === 0 && (
            <li className="px-2 pb-2 text-sm text-muted-foreground">Nenhuma notificação por enquanto.</li>
          )}
          {list.data?.map((n) => {
            const name = n.actor?.display_name ?? "Jogador";
            const body = (
              <>
                <UserAvatar name={name} path={n.actor?.avatar_url ?? null} frame={n.actor?.avatar_frame ?? null} className="rounded-full" />
                <span className="min-w-0 flex-1">
                  <span className="font-bold">{name}</span> {TEXT[n.kind] ?? "interagiu com você"}
                  <span className="block text-xs text-muted-foreground">{timeAgo(n.created_at)}</span>
                </span>
                {!n.read_at && <span aria-label="Nova" className="mt-2 size-2 shrink-0 rounded-full bg-primary" />}
              </>
            );
            const className = cn(row, !n.read_at && "bg-accent/60");
            return (
              <li key={n.id}>
                {n.kind === "announcement" ? (
                  <Link to="/avisos" className={className} onClick={() => onOpenChange(false)}>
                    {body}
                  </Link>
                ) : n.kind === "wall" ? (
                  <Link to="/perfil" search={{ aba: "mural" }} className={className} onClick={() => onOpenChange(false)}>
                    {body}
                  </Link>
                ) : n.kind === "wall_reply" && n.profile_id ? (
                  <Link
                    to="/membro/$userId"
                    params={{ userId: n.profile_id }}
                    search={{ aba: "mural" }}
                    className={className}
                    onClick={() => onOpenChange(false)}
                  >
                    {body}
                  </Link>
                ) : n.community_id ? (
                  <Link
                    to="/comunidades/$communityId"
                    params={{ communityId: n.community_id }}
                    className={className}
                    onClick={() => onOpenChange(false)}
                  >
                    {body}
                  </Link>
                ) : n.post_id ? (
                  <Link to="/publicacao/$postId" params={{ postId: n.post_id }} className={className} onClick={() => onOpenChange(false)}>
                    {body}
                  </Link>
                ) : n.actor ? (
                  <Link to="/membro/$userId" params={{ userId: n.actor.id }} className={className} onClick={() => onOpenChange(false)}>
                    {body}
                  </Link>
                ) : (
                  <div className={className}>{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
