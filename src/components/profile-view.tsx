import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CalendarDays, Camera, ImagePlus, Pencil, Pickaxe, UserCheck, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PostList } from "@/components/post-list";
import { ProfileWall } from "@/components/profile-wall";
import { CrownIcon } from "@/components/role-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { timeAgo, UserAvatar } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { uploadImage, useSignedUrl } from "@/lib/media";
import { useMe } from "@/lib/me";
import { canWriteOnWall, ROLE_LABEL, topRole } from "@/lib/permissions";
import { accentStyle, isHexColor } from "@/lib/profile-colors";
import { cn } from "@/lib/utils";
import { usernameFromAddress } from "@/lib/username";

const BIO_MAX = 300;
const onError = (e: Error) => toast.error(e.message);

/** Profile page in the style of a social network: cover, photo, bio, followers and posts. */
export function ProfileView({ userId, initialTab = "posts" }: { userId: string; initialTab?: "posts" | "wall" }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const mine = me?.id === userId;
  const [editOpen, setEditOpen] = useState(false);
  const [tab, setTab] = useState(initialTab);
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
        .eq("follower_id", me!.id)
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
  useEffect(() => {
    if (!isHexColor(background)) return;
    document.body.style.background = background;
    return () => {
      document.body.style.background = "";
    };
  }, [background]);

  if (member.isLoading) return <p className="text-muted-foreground">Carregando…</p>;
  if (!member.data) return <p className="text-muted-foreground">Membro não encontrado.</p>;
  const m = member.data;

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
      <section className="overflow-hidden rounded-sm border-2 border-border bg-card shadow-block">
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
          <div className="flex items-end justify-between gap-3">
            <UserAvatar
              name={m.display_name}
              path={m.avatar_url}
              className="-mt-14 size-28 rounded-full border-4 border-card text-4xl ring-2 ring-primary"
            />
            {mine ? (
              <Button variant="outline" className="rounded-full font-bold" onClick={() => setEditOpen(true)}>
                <Pencil /> Editar perfil
              </Button>
            ) : (
              <Button
                variant={iFollow.data ? "outline" : "default"}
                className="rounded-full"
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
            <h1 className="min-w-0 break-words text-2xl font-bold leading-tight">{m.display_name}</h1>
            {m.role === "admin" ? (
              <CrownIcon className="size-6" />
            ) : (
              m.role !== "user" && (
                <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-bold text-primary-foreground">
                  {ROLE_LABEL[m.role]}
                </span>
              )
            )}
          </div>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Pickaxe className="size-4 text-primary" /> {m.minecraft_nick || "sem nick do Minecraft"}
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

          <div className="mt-4 grid grid-cols-3 divide-x-2 divide-border overflow-hidden rounded-sm border-2 border-border text-center">
            {stat(m.posts, m.posts === 1 ? "publicação" : "publicações")}
            {stat(m.following, "seguindo", () => setListOpen("following"))}
            {stat(m.followers, m.followers === 1 ? "seguidor" : "seguidores", () => setListOpen("followers"))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-1 rounded-full border-2 border-border bg-card p-1">
        {(
          [
            ["posts", "Publicações"],
            ["wall", "Mural"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            aria-pressed={tab === value}
            onClick={() => setTab(value)}
            className={cn(
              "rounded-full px-4 py-2 font-display text-base font-bold transition-colors",
              tab === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "posts" ? (
        <PostList
          authorId={userId}
          emptyText={mine ? "Você ainda não publicou nada." : "Este membro ainda não publicou nada."}
        />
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
          "follower:profiles!follows_follower_id_fkey(id, display_name, avatar_url), following:profiles!follows_following_id_fkey(id, display_name, avatar_url)",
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
          {list.isLoading && <li className="text-sm text-muted-foreground">Carregando…</li>}
          {list.data?.length === 0 && <li className="text-sm text-muted-foreground">Ninguém por aqui ainda.</li>}
          {list.data?.map((p) => (
            <li key={p.id}>
              <Link
                to="/membro/$userId"
                params={{ userId: p.id }}
                onClick={onClose}
                className="flex items-center gap-3 rounded-sm p-2 font-bold hover:bg-muted"
              >
                <UserAvatar name={p.display_name} path={p.avatar_url} className="rounded-full" />
                <span className="truncate">{p.display_name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

function EditProfile({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [accent, setAccent] = useState<string | null>(null);
  const [background, setBackground] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    setName(me?.profile?.display_name ?? "");
    setBio(me?.profile?.bio ?? "");
    setAccent(me?.profile?.accent_color ?? null);
    setBackground(me?.profile?.background_color ?? null);
  }, [open, me?.profile?.display_name, me?.profile?.bio, me?.profile?.accent_color, me?.profile?.background_color]);

  const save = useMutation({
    mutationFn: async (patch: {
      display_name?: string;
      bio?: string;
      avatar_url?: string;
      cover_url?: string;
      accent_color?: string | null;
      background_color?: string | null;
    }) => {
      if (!me) return;
      const { error } = await supabase.from("profiles").update(patch).eq("id", me.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Perfil atualizado!");
      qc.invalidateQueries();
    },
    onError,
  });

  const upload = useMutation({
    mutationFn: async (v: { file: File; field: "avatar_url" | "cover_url" }) => {
      if (!me) return;
      const path = await uploadImage(me.id, v.file);
      await save.mutateAsync(v.field === "avatar_url" ? { avatar_url: path } : { cover_url: path });
    },
    onError,
  });

  const blocks = useQuery({
    queryKey: ["blocks-detail"],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_blocks")
        .select("blocked_id, blocked:profiles!user_blocks_blocked_id_fkey(display_name)")
        .limit(500);
      if (error) throw error;
      return data;
    },
  });

  const unblock = useMutation({
    mutationFn: async (id: string) => {
      if (!me) return;
      const { error } = await supabase.from("user_blocks").delete().eq("blocker_id", me.id).eq("blocked_id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["blocks"] });
      qc.invalidateQueries({ queryKey: ["blocks-detail"] });
      qc.invalidateQueries({ queryKey: ["unread"] });
    },
    onError,
  });

  if (!me) return null;
  const picker = (field: "avatar_url" | "cover_url", label: string, Icon: typeof Camera) => (
    <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border-2 border-input px-3 py-1.5 text-sm font-semibold hover:bg-muted">
      <Icon className="size-4" /> {upload.isPending && upload.variables?.field === field ? "Enviando…" : label}
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) upload.mutate({ file, field });
          e.target.value = "";
        }}
      />
    </label>
  );

  const colorRow = (id: string, label: string, value: string | null, set: (v: string | null) => void) => (
    <div className="flex items-center gap-3 rounded-sm border-2 border-border p-2">
      <input
        id={`color-${id}`}
        type="color"
        aria-label={label}
        value={value ?? "#f472b6"}
        onChange={(e) => set(e.target.value)}
        className="size-9 shrink-0 cursor-pointer rounded-full border-2 border-border bg-transparent p-0"
      />
      <label htmlFor={`color-${id}`} className="min-w-0 flex-1 text-sm">
        <span className="font-bold">{label}</span>
        <span className="block text-xs text-muted-foreground">{value ?? "Cor do tema"}</span>
      </label>
      {value && (
        <Button type="button" size="sm" variant="ghost" onClick={() => set(null)}>
          Usar a do tema
        </Button>
      )}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar perfil</DialogTitle>
          <DialogDescription>
            Nick de entrada: {usernameFromAddress(me.email)} · Minecraft: {me.profile?.minecraft_nick || "—"}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          {picker("avatar_url", "Trocar foto", Camera)}
          {picker("cover_url", "Trocar capa", ImagePlus)}
        </div>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim().length < 2) {
              toast.error("O nome precisa ter pelo menos 2 letras.");
              return;
            }
            save.mutate(
              { display_name: name.trim(), bio: bio.trim(), accent_color: accent, background_color: background },
              { onSuccess: () => onOpenChange(false) },
            );
          }}
        >
          <div className="space-y-1">
            <Label htmlFor="name">Nome</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="bio">Bio</Label>
            <Textarea
              id="bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={BIO_MAX}
              rows={4}
              placeholder="Conte um pouco sobre você…"
            />
            <p className="text-right text-xs text-muted-foreground">
              {bio.length}/{BIO_MAX}
            </p>
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Cores do perfil</legend>
            {colorRow("accent", "Cor de destaque", accent, setAccent)}
            {colorRow("background", "Cor de fundo", background, setBackground)}
          </fieldset>
          <Button type="submit" disabled={save.isPending}>
            Salvar
          </Button>
        </form>
        <div className="space-y-2 border-t-2 border-dashed border-border pt-3">
          <h3 className="font-bold">Usuários bloqueados</h3>
          {blocks.data?.length === 0 && <p className="text-sm text-muted-foreground">Você não bloqueou ninguém.</p>}
          {blocks.data?.map((b) => (
            <div key={b.blocked_id} className="flex items-center justify-between gap-2">
              <span>{b.blocked?.display_name ?? "Jogador"}</span>
              <Button size="sm" variant="outline" onClick={() => unblock.mutate(b.blocked_id)}>
                Desbloquear
              </Button>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
