import { MemberName } from "@/components/member-name";
import { Loading } from "@/components/loading";
import { friendlyError } from "@/lib/errors";
import grassBlock from "@/assets/grass-block.png.asset.json";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CalendarDays, Pencil, Pin, UserCheck, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useContentExtras } from "@/components/content-feed";
import { PostList } from "@/components/post-list";
import { EditProfile, songOf } from "@/components/profile-edit";
import { ProfileFlags } from "@/components/profile-flags";
import { ProfileMusic } from "@/components/profile-music";
import { ProfileMedals } from "@/components/profile-medals";
import { ProfileWall } from "@/components/profile-wall";
import { useWikiEntries, WikiFeedCard, WikiGrid } from "@/components/wiki";
import { useProfilePin } from "@/components/profile-pin";
import { CrownIcon, AdminCrown } from "@/components/role-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { timeAgo, UserAvatar } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { useSignedUrl } from "@/lib/media";
import { useMe } from "@/lib/me";
import { canWriteOnWall, ROLE_LABEL, topRole } from "@/lib/permissions";
import { accentStyle, isHexColor } from "@/lib/profile-colors";
import { cn } from "@/lib/utils";

const onError = (e: Error) => toast.error(friendlyError(e));

/** Profile page in the style of a social network: cover, photo, bio, followers and posts. */
export function ProfileView({ userId, initialTab = "posts" }: { userId: string; initialTab?: "posts" | "wall" | "wiki" }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const mine = me?.id === userId;
  const [editOpen, setEditOpen] = useState(false);
  const [tab, setTab] = useState<"posts" | "wall" | "wiki">(initialTab);
  // Their quizzes and the quizzes and wikis they republished appear among their publications.
  const extras = useContentExtras({ authorId: userId });
  const pin = useProfilePin(userId);
  const wikis = useWikiEntries();
  const pinnedWiki = wikis.data?.find((entry) => entry.id === pin.data?.wiki_id);
  const [listOpen, setListOpen] = useState<"followers" | "following" | null>(null);

  const member = useQuery({
    queryKey: ["member", userId],
    queryFn: async () => {
      const count = (column: "follower_id" | "following_id") =>
        supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq(column, userId);
      const [profile, roles, followers, following, posts] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", userId),
        count("following_id"),
        count("follower_id"),
        supabase.from("posts").select("id", { count: "exact", head: true }).eq("author_id", userId).is("repost_of", null),
      ]);
      if (profile.error) throw profile.error;
      if (!profile.data) return null;
      return {
        ...profile.data,
        role: topRole((roles.data ?? []).map((r) => r.role)),
        followers: followers.count ?? 0,
        following: following.count ?? 0,
        posts: posts.count ?? 0,
      };
    },
  });

  const iFollow = useQuery({
    queryKey: ["i-follow", userId, me?.id],
    enabled: !!me && !mine,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("follows")
        .select("follower_id")
        .eq("follower_id", me?.id ?? "")
        .eq("following_id", userId)
        .maybeSingle();
      if (error) throw error;
      return !!data;
    },
  });

  const follow = useMutation({
    mutationFn: async () => {
      if (!me) return;
      const { error } = iFollow.data
        ? await supabase.from("follows").delete().eq("follower_id", me.id).eq("following_id", userId)
        : await supabase.from("follows").insert({ follower_id: me.id, following_id: userId });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["i-follow"] });
      qc.invalidateQueries({ queryKey: ["member"] });
      qc.invalidateQueries({ queryKey: ["follow-list"] });
      qc.invalidateQueries({ queryKey: ["following-ids"] });
    },
    onError,
  });

  const coverUrl = useSignedUrl(member.data?.cover_url);

  // The owner's background colour paints the whole page while the profile is open.
  const background = member.data?.background_color;
  const backgroundUrl = useSignedUrl(member.data?.background_image_url);
  useEffect(() => {
    const color = isHexColor(background) ? background : "";
    if (!color && !backgroundUrl) return;
    document.body.style.background = backgroundUrl
      ? `${color} url("${backgroundUrl}") center / cover fixed no-repeat`.trim()
      : color;
    return () => {
      document.body.style.background = "";
    };
  }, [background, backgroundUrl]);

  if (member.isLoading) return <Loading />;
  if (!member.data) return <p className="text-muted-foreground">Membro não encontrado.</p>;
  const m = member.data;

  const song = songOf(m);
  const accent = isHexColor(m.accent_color) ? m.accent_color : null;
  const canWrite = canWriteOnWall(m.wall_permission, { isOwner: mine, follows: !!iFollow.data });

  const stat = (n: number, label: string, onClick?: () => void) => {
    const inner = (
      <>
        <span className="block font-display text-xl font-bold text-foreground">{n}</span>
        <span className="block text-xs text-muted-foreground">{label}</span>
      </>
    );
    return onClick ? (
      <button onClick={onClick} className="px-2 py-2.5 transition-colors hover:bg-muted">
        {inner}
      </button>
    ) : (
      <div className="px-2 py-2.5">{inner}</div>
    );
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5" style={accentStyle(accent)}>
      <section className="overflow-hidden rounded-sm border border-border bg-card shadow-block">
        <div
          className={cn("h-36 sm:h-48", !accent && "bg-gradient-to-br from-accent via-secondary to-accent")}
          style={
            accent
              ? { background: `linear-gradient(135deg, ${accent}, color-mix(in oklab, ${accent} 40%, white))` }
              : undefined
          }
        >
          {coverUrl && <img src={coverUrl} alt="" className="size-full object-cover" />}
        </div>
        <div className="px-5 pb-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <UserAvatar
              name={m.display_name}
              path={m.avatar_url}
              frame={m.avatar_frame}
              className={cn(
                "-mt-14 size-28 shrink-0 rounded-full border-4 border-card text-4xl",
                !m.avatar_frame && "ring-2 ring-primary",
              )}
            />
            {m.thought && (
              <p
                aria-label="Status"
                className="mb-1 mr-auto min-w-0 max-w-64 break-words rounded-2xl rounded-bl-sm border border-border bg-background px-3 py-1.5 text-sm shadow-sm"
              >
                {m.thought}
              </p>
            )}
            {mine ? (
              <Button variant="outline" className="ml-auto font-bold" onClick={() => setEditOpen(true)}>
                <Pencil /> Editar perfil
              </Button>
            ) : (
              <Button
                variant={iFollow.data ? "outline" : "default"}
                disabled={follow.isPending || iFollow.isLoading}
                onClick={() => follow.mutate()}
              >
                {iFollow.data ? (
                  <>
                    <UserCheck /> Seguindo
                  </>
                ) : (
                  <>
                    <UserPlus /> Seguir
                  </>
                )}
              </Button>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <h1
              className="min-w-0 break-words text-2xl font-bold leading-tight"
            >
              <MemberName profile={m} />
            </h1>
            {m.role === "admin" ? (
              <CrownIcon className="size-6" />
            ) : (
              m.role !== "user" && (
                <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-bold text-primary-foreground">
                  {ROLE_LABEL[m.role]}
                </span>
              )
            )}
            {m.pronouns && (
              <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">{m.pronouns}</span>
            )}
            <ProfileFlags flags={m.flags} />
          </div>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <img loading="lazy" decoding="async" src={grassBlock.url} alt="Nick no Minecraft" className="size-4 object-contain" /> {m.minecraft_nick || "sem nick do Minecraft"}
            </span>
            <span className="flex items-center gap-1.5">
              <CalendarDays className="size-4 text-primary" /> Entrou {timeAgo(m.created_at)}
            </span>
          </div>

          {m.bio ? (
            <p className="mt-4 whitespace-pre-wrap break-words">{m.bio}</p>
          ) : (
            mine && <p className="mt-4 text-sm text-muted-foreground">Você ainda não escreveu uma bio.</p>
          )}

          {song && (
            <div className="mt-4">
              <ProfileMusic song={song} />
            </div>
          )}

          <div className="mt-4 grid grid-cols-3 divide-x divide-border overflow-hidden rounded-sm border border-border text-center">
            {stat(m.posts, m.posts === 1 ? "post" : "posts")}
            {stat(m.following, "seguindo", () => setListOpen("following"))}
            {stat(m.followers, m.followers === 1 ? "seguidor" : "seguidores", () => setListOpen("followers"))}
          </div>
          <ProfileMedals userId={userId} memberName={m.display_name} />
        </div>
      </section>

      {pin.isError && <p className="text-sm text-destructive">Não foi possível carregar o destaque do perfil.</p>}
      {(pin.data?.post_id || pinnedWiki) && (
        <section aria-label="Destaque do perfil" className="space-y-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-primary"><Pin className="size-4" /> Fixado no perfil</h2>
          {pin.data?.post_id ? <PostList postId={pin.data.post_id} emptyText="" /> : pinnedWiki ? <WikiFeedCard entry={pinnedWiki} /> : null}
        </section>
      )}
      <div className="grid grid-cols-3 gap-1 rounded-md border border-border bg-card p-1">
        {(
          [
            ["posts", "Posts"],
            ["wiki", "Wikis"],
            ["wall", "Recados"],
          ] as const
        ).map(([value, label]) => (
          <Button variant="ghost"
            key={value}
            aria-pressed={tab === value}
            onClick={() => setTab(value)}
            className={cn(
              "rounded-sm px-4 py-2 text-sm font-bold transition-colors",
              tab === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
            )}
          >
            {label}
          </Button>
        ))}
      </div>
      {tab === "posts" ? (
        <PostList
          authorId={userId}
          {...(pin.data?.post_id ? { excludePostId: pin.data.post_id } : {})}
          extras={extras}
          emptyText={mine ? "Você ainda não publicou nada." : "Este membro ainda não publicou nada."}
        />
      ) : tab === "wiki" ? (
        <WikiGrid authorId={userId} emptyText={mine ? "Você ainda não criou nenhuma wiki." : "Este membro ainda não criou nenhuma wiki."} />
      ) : (
        <ProfileWall profileId={userId} permission={m.wall_permission} canWrite={canWrite} />
      )}

      <FollowList userId={userId} kind={listOpen} onClose={() => setListOpen(null)} />
      {mine && <EditProfile open={editOpen} onOpenChange={setEditOpen} />}
    </div>
  );
}

function FollowList({
  userId,
  kind,
  onClose,
}: {
  userId: string;
  kind: "followers" | "following" | null;
  onClose: () => void;
}) {
  const list = useQuery({
    queryKey: ["follow-list", userId, kind],
    enabled: !!kind,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("follows")
        .select(
          "follower:profiles!follows_follower_id_fkey(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font), following:profiles!follows_following_id_fkey(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font)",
        )
        .eq(kind === "followers" ? "following_id" : "follower_id", userId)
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data.flatMap((f) => {
        const p = kind === "followers" ? f.follower : f.following;
        return p ? [p] : [];
      });
    },
  });

  return (
    <Dialog open={!!kind} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{kind === "followers" ? "Seguidores" : "Seguindo"}</DialogTitle>
          <DialogDescription className="sr-only">Lista de pessoas</DialogDescription>
        </DialogHeader>
        <ul className="max-h-80 space-y-1 overflow-y-auto">
          {list.isLoading && <li><Loading /></li>}
          {list.data?.length === 0 && <li className="text-sm text-muted-foreground">Ninguém por aqui ainda.</li>}
          {list.data?.map((p) => (
            <li key={p.id}>
              <Link
                to="/membro/$userId"
                params={{ userId: p.id }}
                onClick={onClose}
                className="flex items-center gap-3 rounded-sm p-2 font-bold hover:bg-muted"
              >
                <UserAvatar name={p.display_name} path={p.avatar_url} frame={p.avatar_frame} className="rounded-full" />
                <MemberName profile={p} className="truncate" />
                <AdminCrown userId={p.id} />
              </Link>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
