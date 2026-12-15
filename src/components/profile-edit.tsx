import { MemberName } from "@/components/member-name";
import { Link } from "@tanstack/react-router";
import { UserAvatar } from "@/components/user-avatar";
import { AVATAR_FRAMES, avatarFrame, type AvatarFrame } from "@/lib/avatar-frames";
import { friendlyError } from "@/lib/errors";
import { NAME_FONTS } from "@/lib/name-style";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, ImagePlus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Flag } from "@/components/profile-flags";
import { MusicPicker, type ProfileSong } from "@/components/profile-music";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { MAX_BACKGROUND_BYTES, uploadImage, useSignedUrl } from "@/lib/media";
import { useMe } from "@/lib/me";
import { youtubeThumb } from "@/lib/music";
import { BR_STATES, countries, flagLabel, isKnownFlag, MAX_FLAGS, PRIDE_FLAGS, PRONOUNS, toggleFlag } from "@/lib/profile-extras";
import { usernameFromAddress } from "@/lib/username";
import { cn } from "@/lib/utils";

const BIO_MAX = 300;
const onError = (e: Error) => toast.error(friendlyError(e));
const TABS = [
  ["about", "Sobre"],
  ["look", "Aparência"],
  ["music", "Música"],
  ["blocked", "Bloqueados"],
] as const;

type ImageField = "avatar_url" | "cover_url" | "background_image_url";
type ProfileRow = NonNullable<NonNullable<ReturnType<typeof useMe>["data"]>["profile"]>;

const FRAME_CREATOR_IDS = AVATAR_FRAMES.map((frame) => frame.creator.profileId);

/** The song stored on a profile row, if any. */
export function songOf(p: Pick<ProfileRow, "music_track_id" | "music_title" | "music_artist" | "music_preview_url" | "music_artwork_url" | "music_start" | "music_length" | "music_youtube_id">): ProfileSong | null {
  if (p.music_youtube_id && p.music_title) {
    return {
      id: 0,
      title: p.music_title,
      artist: p.music_artist ?? "",
      previewUrl: "",
      artworkUrl: youtubeThumb(p.music_youtube_id),
      youtubeId: p.music_youtube_id,
      start: p.music_start,
      length: p.music_length,
    };
  }
  if (!p.music_track_id || !p.music_title || !p.music_preview_url) return null;
  return {
    id: p.music_track_id,
    title: p.music_title,
    artist: p.music_artist ?? "",
    previewUrl: p.music_preview_url,
    artworkUrl: p.music_artwork_url ?? "",
    start: p.music_start,
    length: p.music_length,
  };
}

export function EditProfile({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const profile = me?.profile;
  const { data: frameCreators } = useQuery({
    queryKey: ["avatar-frame-creators", FRAME_CREATOR_IDS],
    enabled: open,
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, display_name, avatar_url")
        .in("id", FRAME_CREATOR_IDS);
      if (error) return [];
      return data ?? [];
    },
  });
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("about");
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [pronouns, setPronouns] = useState("");
  const [thought, setThought] = useState("");
  const [nameColor, setNameColor] = useState<string | null>(null);
  const [nameColor2, setNameColor2] = useState<string | null>(null);
  const [nameFont, setNameFont] = useState<string | null>(null);
  const [avatarFrameId, setAvatarFrameId] = useState<AvatarFrame | null>(null);
  const [flags, setFlags] = useState<string[]>([]);
  const [accent, setAccent] = useState<string | null>(null);
  const [background, setBackground] = useState<string | null>(null);
  const [song, setSong] = useState<ProfileSong | null>(null);

  // Fill the form each time the window opens.
  useEffect(() => {
    if (!open || !profile) return;
    setTab("about");
    setName(profile.display_name);
    setBio(profile.bio);
    setPronouns(profile.pronouns);
    setThought(profile.thought);
    setNameColor(profile.name_color);
    setNameColor2(profile.name_color ? profile.name_color_2 : null);
    setNameFont(profile.name_font);
    setAvatarFrameId(avatarFrame(profile.avatar_frame)?.id ?? null);
    setFlags(profile.flags.filter(isKnownFlag));
    setAccent(profile.accent_color);
    setBackground(profile.background_color);
    setSong(songOf(profile));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const save = useMutation({
    mutationFn: async (patch: Partial<ProfileRow>) => {
      if (!me) return;
      const { error } = await supabase.from("profiles").update(patch).eq("id", me.id);
      if (error) throw new Error("Não foi possível salvar o perfil.");
    },
    onSuccess: () => {
      toast.success("Perfil atualizado!");
      qc.invalidateQueries();
    },
    onError,
  });

  const upload = useMutation({
    mutationFn: async (v: { file: File; field: ImageField }) => {
      if (!me) return;
      const path = await uploadImage(me.id, v.file, v.field === "background_image_url" ? MAX_BACKGROUND_BYTES : undefined);
      await save.mutateAsync({ [v.field]: path });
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

  const backgroundUrl = useSignedUrl(profile?.background_image_url);

  if (!me) return null;

  const picker = (field: ImageField, label: string, Icon: typeof Camera) => (
    <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-input px-3 py-1.5 text-sm font-semibold hover:bg-muted">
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
    <div className="flex items-center gap-3 rounded-md border border-border p-2">
      <input
        id={`color-${id}`}
        type="color"
        aria-label={label}
        value={value ?? "#6d3fc4"}
        onChange={(e) => set(e.target.value)}
        className="size-9 shrink-0 cursor-pointer rounded-md border border-border bg-transparent p-0"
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

  const gradient = !!nameColor && !!nameColor2;
  const full = flags.length >= MAX_FLAGS;

  const frameChoice = (id: AvatarFrame | null, label: string) => (
    <Button
      key={id ?? "sem-moldura"}
      type="button"
      variant="outline"
      role="radio"
      aria-checked={avatarFrameId === id}
      onClick={() => setAvatarFrameId(id)}
      className={cn(
        "h-auto min-w-0 flex-col items-center gap-2 whitespace-normal rounded-md border px-2 py-3 text-xs font-bold",
        avatarFrameId === id ? "border-primary bg-accent text-accent-foreground" : "border-border hover:bg-muted",
      )}
    >
      <UserAvatar
        name={name.trim() || "Você"}
        path={profile?.avatar_url ?? null}
        frame={id}
        className="size-16 rounded-full text-xl"
      />
      <span>{label}</span>
    </Button>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar perfil</DialogTitle>
          <DialogDescription>
            Nick de entrada: {usernameFromAddress(me.email)} · Minecraft: {profile?.minecraft_nick || "—"}
          </DialogDescription>
        </DialogHeader>

        <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-border">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={cn(
                "-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-bold",
                tab === id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <form
          className="min-w-0 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim().length < 2) {
              setTab("about");
              toast.error("O nome precisa ter pelo menos 2 letras.");
              return;
            }
            save.mutate(
              {
                display_name: name.trim(),
                bio: bio.trim(),
                pronouns,
                thought: thought.trim(),
                name_color: nameColor,
                name_color_2: nameColor ? nameColor2 : null,
                name_font: nameFont,
                avatar_frame: avatarFrameId,
                flags,
                accent_color: accent,
                background_color: background,
                music_youtube_id: song?.youtubeId ?? null,
                music_track_id: song && !song.youtubeId ? song.id : null,
                music_title: song?.title.slice(0, 200) ?? null,
                music_artist: song?.artist.slice(0, 200) ?? null,
                music_preview_url: song && !song.youtubeId ? song.previewUrl : null,
                music_artwork_url: song && !song.youtubeId ? song.artworkUrl || null : null,
                music_start: song?.start ?? 0,
                music_length: song?.length ?? 30,
              },
              { onSuccess: () => onOpenChange(false) },
            );
          }}
        >
          {tab === "about" && (
            <>
              <div className="space-y-1">
                <div className="flex flex-wrap gap-2">
                  {picker("avatar_url", "Trocar foto", Camera)}
                  {picker("cover_url", "Trocar capa", ImagePlus)}
                </div>
                <p className="text-xs text-muted-foreground">Foto e capa aceitam imagem ou GIF animado (GIF de até 15 MB).</p>
              </div>
              <div className="space-y-1">
                <Label htmlFor="name">Nome</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="pronouns">Pronomes</Label>
                <select id="pronouns" className="field" value={pronouns} onChange={(e) => setPronouns(e.target.value)}>
                  <option value="">Não mostrar</option>
                  {PRONOUNS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="thought">Status (um pensamento)</Label>
                <Input
                  id="thought"
                  value={thought}
                  onChange={(e) => setThought(e.target.value)}
                  maxLength={60}
                  placeholder="No que você está pensando?"
                />
                <p className="text-right text-xs text-muted-foreground">{thought.length}/60</p>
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
            </>
          )}

          {tab === "look" && (
            <>
              <fieldset className="space-y-2">
                <legend className="text-sm font-bold">Moldura do avatar</legend>
                <p className="text-xs text-muted-foreground">Escolha uma moldura para aparecer ao redor da sua foto no perfil.</p>
                <div role="radiogroup" aria-label="Moldura do avatar" className="grid grid-cols-2 gap-2">
                  {frameChoice(null, "Sem moldura")}
                  {AVATAR_FRAMES.map((frame) => frameChoice(frame.id, frame.label))}
                </div>
                {AVATAR_FRAMES.filter((frame) => frame.id === avatarFrameId).map((frame) => {
                  const creator = frameCreators?.find((p) => p.id === frame.creator.profileId);
                  const creatorName = creator?.display_name ?? frame.creator.name;
                  return (
                    <div key={frame.id} className="flex items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-2">
                      <UserAvatar name={creatorName} path={creator?.avatar_url ?? null} className="size-8 rounded-full" />
                      <p className="min-w-0 text-xs text-muted-foreground">
                        {frame.label} · Criador:{" "}
                        <Link
                          to="/membro/$userId"
                          params={{ userId: frame.creator.profileId }}
                          className="font-semibold text-primary underline underline-offset-2"
                          onClick={() => onOpenChange(false)}
                        >
                          {creatorName}
                        </Link>
                      </p>
                    </div>
                  );
                })}
              </fieldset>
              <fieldset className="space-y-2">
                <legend className="text-sm font-bold">Cores do perfil</legend>
                {colorRow("accent", "Cor de destaque", accent, setAccent)}
                {colorRow("background", "Cor de fundo", background, setBackground)}
              </fieldset>
              <fieldset className="space-y-2">
                <legend className="text-sm font-bold">Nome</legend>
                <p
                  aria-label="Como o nome vai aparecer"
                  className="rounded-md border border-border bg-background px-3 py-3 text-center text-2xl font-bold"
                >
                  <MemberName
                    profile={{
                      display_name: name.trim() || "Seu nome",
                      name_color: nameColor,
                      name_color_2: gradient ? nameColor2 : null,
                      name_font: nameFont,
                    }}
                  />
                </p>
                <div role="radiogroup" aria-label="Tipo de cor do nome" className="grid grid-cols-2 gap-2">
                  {(["Sólido", "Gradiente"] as const).map((label) => {
                    const on = (label === "Gradiente") === gradient;
                    return (
                      <button
                        key={label}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => {
                          if (label === "Sólido") return setNameColor2(null);
                          setNameColor(nameColor ?? "#8b5cf6");
                          setNameColor2(nameColor2 ?? "#f5b301");
                        }}
                        className={cn(
                          "rounded-md border px-3 py-2 text-sm font-bold",
                          on ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted",
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
                {colorRow("name", gradient ? "Primeira cor do nome" : "Cor do nome", nameColor, (v) => {
                  setNameColor(v);
                  if (!v) setNameColor2(null);
                })}
                {gradient && colorRow("name2", "Segunda cor do nome", nameColor2, (v) => setNameColor2(v))}
                <div role="radiogroup" aria-label="Fonte do nome" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {NAME_FONTS.map((font) => (
                    <button
                      key={font.label}
                      type="button"
                      role="radio"
                      aria-checked={nameFont === font.id}
                      onClick={() => setNameFont(font.id)}
                      style={font.family ? { fontFamily: font.family } : undefined}
                      className={cn(
                        "rounded-md border px-3 py-2 text-base font-bold",
                        nameFont === font.id ? "border-primary bg-accent text-accent-foreground" : "border-border hover:bg-muted",
                      )}
                    >
                      {font.label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset className="space-y-2">
                <legend className="text-sm font-bold">Imagem de fundo</legend>
                {backgroundUrl && (
                  <img loading="lazy" decoding="async" src={backgroundUrl} alt="Imagem de fundo atual" className="h-24 w-full rounded-md border border-border object-cover" />
                )}
                <div className="flex flex-wrap gap-2">
                  {picker("background_image_url", profile?.background_image_url ? "Trocar imagem de fundo" : "Escolher imagem de fundo", ImagePlus)}
                  {profile?.background_image_url && (
                    <Button type="button" size="sm" variant="ghost" disabled={save.isPending} onClick={() => save.mutate({ background_image_url: null })}>
                      Tirar a imagem
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">Fica atrás do seu perfil, no lugar da cor de fundo. Imagem ou GIF de até 5 MB.</p>
              </fieldset>
              <fieldset className="space-y-2">
                <legend className="text-sm font-bold">
                  Bandeiras ({flags.length}/{MAX_FLAGS})
                </legend>
                {flags.length > 0 && (
                  <ul className="flex flex-wrap gap-2">
                    {flags.map((id) => (
                      <li key={id} className="flex items-center gap-1.5 rounded-md border border-border py-1 pr-1 pl-2 text-sm">
                        <Flag id={id} /> {flagLabel(id)}
                        <button
                          type="button"
                          aria-label={`Tirar bandeira ${flagLabel(id)}`}
                          className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                          onClick={() => setFlags(toggleFlag(flags, id))}
                        >
                          <X className="size-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {full ? (
                  <p className="text-xs text-muted-foreground">Você já escolheu as 3 bandeiras. Tire uma para trocar.</p>
                ) : (
                  <>
                    <select
                      className="field"
                      aria-label="Adicionar bandeira de país"
                      value=""
                      onChange={(e) => e.target.value && setFlags(toggleFlag(flags, e.target.value))}
                    >
                      <option value="">Adicionar bandeira de país…</option>
                      {countries()
                        .filter((c) => !flags.includes(c.id))
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                    </select>
                    <select
                      className="field"
                      aria-label="Adicionar bandeira de estado do Brasil"
                      value=""
                      onChange={(e) => e.target.value && setFlags(toggleFlag(flags, e.target.value))}
                    >
                      <option value="">Adicionar bandeira de estado do Brasil…</option>
                      {BR_STATES.filter((c) => !flags.includes(c.id)).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <div className="flex flex-wrap gap-1.5">
                      {PRIDE_FLAGS.filter((f) => !flags.includes(f.id)).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setFlags(toggleFlag(flags, f.id))}
                          className="flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs font-semibold hover:bg-muted"
                        >
                          <Flag id={f.id} /> {f.label}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </fieldset>
            </>
          )}

          {tab === "music" && <MusicPicker value={song} onChange={setSong} />}

          {tab === "blocked" && (
            <div className="space-y-2">
              {blocks.data?.length === 0 && <p className="text-sm text-muted-foreground">Você não bloqueou ninguém.</p>}
              {blocks.data?.map((b) => (
                <div key={b.blocked_id} className="flex items-center justify-between gap-2">
                  <span>{b.blocked?.display_name ?? "Jogador"}</span>
                  <Button type="button" size="sm" variant="outline" onClick={() => unblock.mutate(b.blocked_id)}>
                    Desbloquear
                  </Button>
                </div>
              ))}
            </div>
          )}

          {tab !== "blocked" && (
            <Button type="submit" disabled={save.isPending}>
              Salvar
            </Button>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
