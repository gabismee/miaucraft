import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { confirmAction } from "@/components/confirm";
import { Loading } from "@/components/loading";
import { friendlyError } from "@/lib/errors";
import { createFileRoute } from "@tanstack/react-router";
import { BarChart3, BookOpen, FileText, Gamepad2, ImagePlus, type LucideIcon, Music, PenLine, Plus, Search, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PostList } from "@/components/post-list";
import { AudioField, type AudioTake, StickerField } from "@/components/post-extras";
import { MusicPicker, type ProfileSong } from "@/components/profile-music";
import { QuizForm } from "@/components/quiz-form";
import { useContentExtras } from "@/components/content-feed";
import { QuizBrowser } from "@/components/quiz-list";
import { RichEditor } from "@/components/rich-text";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ContentTypeBadge, CONTENT_TYPES } from "@/components/content-type-badge";
import { timeAgo } from "@/components/user-avatar";
import { WikiForm, WikiGrid } from "@/components/wiki";
import { supabase } from "@/integrations/supabase/client";
import { uploadAudio } from "@/lib/audio";
import { uploadImage } from "@/lib/media";
import { postHasSomething, songColumns } from "@/lib/posts";
import { useMe } from "@/lib/me";
import { plainText, POST_MAX_CHARS } from "@/lib/rich-text";
import { cn } from "@/lib/utils";

const TYPES = ["tudo", "post", "poll", "quiz", "wiki"] as const;
type FeedType = (typeof TYPES)[number];
const TYPE_LABEL: Record<FeedType, string> = { tudo: "Tudo", post: "Posts", poll: "Enquetes", quiz: "Quizzes", wiki: "Wikis" };

type Kind = Exclude<FeedType, "tudo">;
const KINDS: { id: Kind; label: string; icon: LucideIcon }[] = [
  { id: "post", label: "Post", icon: PenLine },
  { id: "poll", label: "Enquete", icon: BarChart3 },
  { id: "quiz", label: "Quiz", icon: Gamepad2 },
  { id: "wiki", label: "Wiki", icon: BookOpen },
];

export const Route = createFileRoute("/_authenticated/_app/feed")({
  head: () => ({ meta: [
    { title: "Posts — MiauCraft" },
    { name: "description", content: "Explore posts, enquetes, quizzes e wikis dos membros do MiauCraft." },
    { property: "og:title", content: "Posts — MiauCraft" },
    { property: "og:description", content: "Explore posts, enquetes, quizzes e wikis dos membros do MiauCraft." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  // `?tipo=quiz` opens the list already filtered (used by the "back" links of a quiz or wiki page).
  validateSearch: (search: Record<string, unknown>): { tipo?: Kind } => {
    const tipo = KINDS.find((k) => k.id === search["tipo"])?.id;
    return tipo ? { tipo } : {};
  },
  component: Feed,
});

const MAX_POLL_OPTIONS = 4;
const MAX_POST_IMAGES = 10;

function Feed() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const navigate = Route.useNavigate();
  const type: FeedType = Route.useSearch().tipo ?? "tudo";
  const setType = (t: FeedType) => navigate({ search: t === "tudo" ? {} : { tipo: t }, replace: true, resetScroll: false });
  const [kind, setKindState] = useState<Kind>("post");
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setTerm(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const extras = useContentExtras({ term });
  const savedExtras = useContentExtras({ term, saved: true });
  const [text, setText] = useState("");
  const [editorKey, setEditorKey] = useState(0);
  const [files, setFiles] = useState<File[]>([]);
  const [poll, setPoll] = useState<string[] | null>(null);
  const [stickerId, setStickerId] = useState<string | null>(null);
  const [audio, setAudio] = useState<AudioTake | null>(null);
  const [song, setSong] = useState<ProfileSong | null>(null);
  const [musicOpen, setMusicOpen] = useState(false);
  const [tab, setTab] = useState<"all" | "following" | "saved">("all");
  // A draft being continued: its id, its saved image and the text the editor starts with.
  const [draftId, setDraftId] = useState<string | null>(null);
  const [draftImage, setDraftImage] = useState<string | null>(null);
  const [initial, setInitial] = useState("");
  const [showDrafts, setShowDrafts] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);

  const drafts = useQuery({
    queryKey: ["drafts", me?.id],
    enabled: !!me,
    queryFn: async () => {
      if (!me) return [];
      const { data, error } = await supabase
        .from("post_drafts")
        .select("id, content, image_url, poll_options, updated_at")
        .eq("author_id", me.id)
        .order("updated_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

  // An enquete is a publication with options, so choosing it only opens the options.
  const setKind = (k: Kind) => {
    setKindState(k);
    if (k === "poll") setPoll((p) => p ?? ["", ""]);
    if (k === "post") setPoll(null);
  };

  const reset = () => {
    setText("");
    setInitial("");
    setEditorKey((k) => k + 1);
    setFiles([]);
    setStickerId(null);
    setAudio(null);
    setSong(null);
    setMusicOpen(false);
    setPoll(kind === "poll" ? ["", ""] : null);
    setDraftId(null);
    setDraftImage(null);
  };

  const saveDraft = useMutation({
    mutationFn: async () => {
      if (!me) return;
      const typed = plainText(text).trim();
      const options = poll ? poll.map((o) => o.trim()).filter(Boolean) : [];
      if (!typed && files.length === 0 && !draftImage && options.length === 0) throw new Error("Escreva algo antes de guardar o rascunho.");
      const image_url = files[0] ? await uploadImage(me.id, files[0]) : draftImage;
      const row = { content: typed ? text : "", image_url, poll_options: options, updated_at: new Date().toISOString() };
      const { error } = draftId
        ? await supabase.from("post_drafts").update(row).eq("id", draftId)
        : await supabase.from("post_drafts").insert({ ...row, author_id: me.id });
      if (error) throw new Error("Não foi possível guardar o rascunho.");
    },
    onSuccess: () => {
      const extras = !!stickerId || !!audio || !!song;
      reset();
      toast.success(extras ? "Rascunho guardado. Sticker, áudio e música não ficam no rascunho." : "Rascunho guardado. Só você vê.");
      qc.invalidateQueries({ queryKey: ["drafts"] });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const removeDraft = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("post_drafts").delete().eq("id", id);
      if (error) throw new Error("Não foi possível apagar o rascunho.");
    },
    onSuccess: (_d, id) => {
      if (id === draftId) reset();
      qc.invalidateQueries({ queryKey: ["drafts"] });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const following = useQuery({
    queryKey: ["following-ids", me?.id],
    enabled: !!me && tab === "following",
    queryFn: async () => {
      if (!me) return [];
      const { data, error } = await supabase.from("follows").select("following_id").eq("follower_id", me.id).limit(1000);
      if (error) throw error;
      return data.map((f) => f.following_id);
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      if (!me) return;
      const typed = plainText(text).trim();
      const options = poll ? poll.map((o) => o.trim()).filter(Boolean) : [];
      if (poll && options.length < 2) throw new Error("A enquete precisa de pelo menos 2 opções.");
      if (poll && !typed) throw new Error("Escreva a pergunta da enquete.");
      if (files.length > MAX_POST_IMAGES) throw new Error("No máximo 10 imagens por post.");
      if (!postHasSomething({ letters: typed.length, images: files.length + (draftImage ? 1 : 0), sticker: !!stickerId, audio: !!audio, music: !!song }))
        throw new Error("Escreva algo ou escolha uma imagem, um sticker, um áudio ou uma música.");
      if (typed.length > POST_MAX_CHARS) throw new Error(`O texto pode ter no máximo ${POST_MAX_CHARS} letras.`);
      const image_url = files.length === 0 ? draftImage : null;
      const audio_url = audio ? await uploadAudio(me.id, audio.blob) : null;
      const { data, error } = await supabase
        .from("posts")
        .insert({
          author_id: me.id,
          content: typed ? text : "",
          image_url,
          sticker_id: stickerId,
          audio_url,
          audio_seconds: audio?.seconds ?? null,
          ...songColumns(song),
        })
        .select("id")
        .single();
      if (error) {
        if (audio_url) await supabase.storage.from("media").remove([audio_url]);
        throw error;
      }
      if (files.length > 0) {
        const images = await Promise.all(files.map(async (f, position) => ({ post_id: data.id, image_url: await uploadImage(me.id, f), position })));
        const res = await supabase
          .from("post_images")
          .insert(images);
        if (res.error) {
          await supabase.from("posts").delete().eq("id", data.id);
          throw res.error;
        }
      }
      if (options.length > 0) {
        const res = await supabase
          .from("poll_options")
          .insert(options.map((label, position) => ({ post_id: data.id, label, position })));
        if (res.error) {
          await supabase.from("posts").delete().eq("id", data.id);
          throw res.error;
        }
      }
      // A published draft is no longer a draft.
      if (draftId) await supabase.from("post_drafts").delete().eq("id", draftId);
    },
    onSuccess: () => {
      reset();
      qc.invalidateQueries({ queryKey: ["posts"] });
      qc.invalidateQueries({ queryKey: ["drafts"] });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const letters = plainText(text).trim().length;
  const postFilter = { search: term, ...(type === "post" || type === "poll" ? { kind: type } : {}) };
  const chip = "flex cursor-pointer items-center gap-2 rounded-full border border-input px-3 py-1.5 text-sm font-semibold hover:bg-muted";

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="title-marker text-3xl font-bold">Posts</h1>
        <Button aria-expanded={composerOpen} aria-controls="criar-publicacao" variant={composerOpen ? "outline" : "default"} onClick={() => setComposerOpen((v) => !v)}>
          {composerOpen ? <X /> : <Plus />}{composerOpen ? "Fechar" : "Novo post"}
        </Button>
      </div>
      {composerOpen && <section id="criar-publicacao" aria-label="Criar post" className="space-y-3 border-y border-border py-4">
        <div role="group" aria-label="O que você quer criar?" className="grid grid-cols-4 gap-1 rounded-md bg-muted p-1">
          {KINDS.map((k) => (
            <Button variant="ghost"
              key={k.id}
              type="button"
              aria-pressed={kind === k.id}
              onClick={() => setKind(k.id)}
              className={cn(
                "flex flex-col items-center gap-1 rounded-sm px-1 py-2 text-xs font-bold transition-colors sm:flex-row sm:justify-center sm:gap-2 sm:text-sm",
                kind === k.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <k.icon className="size-4" />
              {k.label}
            </Button>
          ))}
        </div>
        {kind === "quiz" && <QuizForm onDone={() => setType("quiz")} />}
        {kind === "wiki" && <WikiForm />}
        {(kind === "post" || kind === "poll") && (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
        className="space-y-3"
      >
        {draftId && (
          <p className="flex items-center justify-between gap-2 rounded-md bg-accent px-3 py-1.5 text-xs font-bold text-accent-foreground">
            Continuando um rascunho
            <button type="button" className="underline" onClick={reset}>
              Começar do zero
            </button>
          </p>
        )}
        <RichEditor
          key={editorKey}
          initial={initial}
          onChange={setText}
          placeholder={poll ? "Qual é a pergunta da enquete?" : "O que você construiu hoje?"}
        />
        <p
          aria-live="polite"
          className={cn("text-right text-xs font-bold", letters > POST_MAX_CHARS ? "text-destructive" : "text-muted-foreground")}
        >
          {letters}/{POST_MAX_CHARS} letras
        </p>
        {poll && (
          <div className="space-y-2 rounded-sm bg-muted p-3">
            <p className="text-sm font-bold">Opções da enquete</p>
            {poll.map((o, i) => (
              <div key={i} className="flex gap-2">
                <Input
                  value={o}
                  maxLength={80}
                  placeholder={`Opção ${i + 1}`}
                  aria-label={`Opção ${i + 1} da enquete`}
                  className="bg-card"
                  onChange={(e) => setPoll(poll.map((x, j) => (j === i ? e.target.value : x)))}
                />
                {poll.length > 2 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remover opção ${i + 1}`}
                    onClick={() => setPoll(poll.filter((_, j) => j !== i))}
                  >
                    <X />
                  </Button>
                )}
              </div>
            ))}
            {poll.length < MAX_POLL_OPTIONS && (
              <Button type="button" variant="outline" size="sm" onClick={() => setPoll([...poll, ""])}>
                <Plus /> Adicionar opção
              </Button>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <label className={chip}>
            <ImagePlus className="size-4" /> Imagens (máx. 10)
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(e) => {
                const next = [...(e.target.files ?? [])].slice(0, MAX_POST_IMAGES);
                setFiles(next);
              }}
            />
          </label>
          {files.length > 0 && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              {files.length} imagem(es)
              <button type="button" onClick={() => setFiles([])} aria-label="Remover todas as imagens">
                <X className="size-3" />
              </button>
            </span>
          )}
          {files.length === 0 && draftImage && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              Imagem do rascunho
              <button type="button" onClick={() => setDraftImage(null)} aria-label="Remover imagem do rascunho">
                <X className="size-3" />
              </button>
            </span>
          )}
          <StickerField value={stickerId} onChange={setStickerId} />
          <AudioField value={audio} onChange={setAudio} chipClass={chip} />
          <button
            type="button"
            aria-expanded={musicOpen}
            className={cn(chip, (musicOpen || song) && "border-primary bg-accent text-accent-foreground")}
            onClick={() => setMusicOpen((v) => !v)}
          >
            <Music className="size-4" /> {song ? "Música escolhida" : "Música"}
          </button>
          {musicOpen && (
            <div className="w-full rounded-md border border-border bg-muted/40 p-3">
              <MusicPicker value={song} onChange={setSong} searchOnly removeLabel="Tirar a música do post" />
            </div>
          )}
          <Button
            type="button"
            variant="outline"
            className="ml-auto"
            disabled={saveDraft.isPending || create.isPending}
            onClick={() => saveDraft.mutate()}
          >
            {saveDraft.isPending ? "Guardando…" : "Guardar rascunho"}
          </Button>
          <Button type="submit" disabled={create.isPending || saveDraft.isPending || letters > POST_MAX_CHARS}>
            {create.isPending ? "Publicando…" : "Publicar"}
          </Button>
        </div>
      </form>
        )}
      </section>}
      {!!drafts.data?.length && (
        <section className="rounded-sm border border-border bg-card">
          <button
            type="button"
            aria-expanded={showDrafts}
            onClick={() => setShowDrafts((v) => !v)}
            className="flex w-full items-center gap-2 px-4 py-3 text-sm font-bold"
          >
            <FileText className="size-4 text-primary" /> Rascunhos ({drafts.data.length})
            <span className="ml-auto text-xs font-semibold text-muted-foreground">{showDrafts ? "Esconder" : "Mostrar"}</span>
          </button>
          {showDrafts && (
            <ul className="divide-y divide-border border-t border-border">
              {drafts.data.map((d) => (
                <li key={d.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{plainText(d.content).trim() || "(sem texto)"}</p>
                    <p className="text-xs text-muted-foreground">
                      {timeAgo(d.updated_at)}
                      {d.image_url ? " · com imagem" : ""}
                      {d.poll_options.length > 0 ? " · com enquete" : ""}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setComposerOpen(true);
                      setDraftId(d.id);
                      setDraftImage(d.image_url);
                      setFiles([]);
                      setKindState(d.poll_options.length > 0 ? "poll" : "post");
                      setPoll(d.poll_options.length > 0 ? [...d.poll_options, ...(d.poll_options.length < 2 ? [""] : [])] : null);
                      setText(d.content);
                      setInitial(d.content);
                      setEditorKey((k) => k + 1);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    Continuar
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Apagar rascunho"
                    onClick={() => void confirmAction("Apagar este rascunho?").then((ok) => { if (ok) removeDraft.mutate(d.id); })}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <div className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar posts, quizzes e wikis"
            aria-label="Pesquisar posts, quizzes e wikis"
            className="pl-9"
            maxLength={80}
          />
        </div>
        <div role="group" aria-label="O que mostrar" className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {TYPES.map((t) => (
            <Button variant="ghost"
              key={t}
              aria-pressed={type === t}
              onClick={() => setType(t)}
              className={cn(
                "h-11 gap-1.5 rounded-sm border px-2 text-xs font-semibold sm:text-sm",
                type === t ? "border-primary bg-accent text-accent-foreground ring-1 ring-primary" : "border-border bg-card text-muted-foreground hover:bg-muted",
              )}
            >
              {t === "tudo" ? <FileText className="size-4" /> : (() => { const Icon = CONTENT_TYPES[t].icon; return <Icon className="size-4" />; })()}
              {TYPE_LABEL[t]}
            </Button>
          ))}
        </div>
        {type !== "quiz" && type !== "wiki" && (
          <div role="group" aria-label="De quem" className="flex flex-wrap gap-2">
            {(
              [
                ["all", "Todos"],
                ["following", "Seguindo"],
                ["saved", "Salvos"],
              ] as const
            ).map(([value, label]) => (
              <Button variant="ghost" size="sm"
                key={value}
                aria-pressed={tab === value}
                onClick={() => setTab(value)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-bold",
                  tab === value ? "bg-accent text-accent-foreground ring-1 ring-primary" : "bg-muted text-muted-foreground hover:bg-accent",
                )}
              >
                {label}
              </Button>
            ))}
          </div>
        )}
      </div>
      <div className="flex items-center justify-between border-b border-border pb-3">
        <h2 className="text-lg font-semibold">{TYPE_LABEL[type]}{type !== "quiz" && type !== "wiki" && tab !== "all" ? ` · ${tab === "saved" ? "Salvos" : "Seguindo"}` : ""}</h2>
        {type !== "tudo" && <ContentTypeBadge kind={type} />}
      </div>
      {type === "quiz" ? (
        <QuizBrowser search={term} />
      ) : type === "wiki" ? (
        <WikiGrid search={term} emptyText="Ainda não há nenhuma wiki. Crie a primeira!" />
      ) : tab === "all" ? (
        <PostList
          {...postFilter}
          extras={type === "tudo" ? extras : []}
          emptyText={term ? "Nada encontrado." : "Ainda não há posts. Seja a primeira pessoa a postar!"}
        />
      ) : tab === "saved" ? (
        <PostList
          saved
          {...postFilter}
          extras={type === "tudo" ? savedExtras : []}
          emptyText={term ? "Nada encontrado." : "Você ainda não salvou nada. Toque em “Salvar” em um post, quiz ou wiki para guardar aqui."}
        />
      ) : following.data ? (
        <PostList
          authorIds={following.data}
          {...postFilter}
          emptyText={term ? "Nada encontrado." : "Nada por aqui ainda. Siga outras pessoas para ver os posts delas."}
        />
      ) : (
        <Loading />
      )}
    </div>
  );
}
