import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BarChart3, FileText, Gamepad2, ImagePlus, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PostList } from "@/components/post-list";
import { RichEditor } from "@/components/rich-text";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { timeAgo } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { uploadImage } from "@/lib/media";
import { useMe } from "@/lib/me";
import { plainText, POST_MAX_CHARS } from "@/lib/rich-text";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_app/feed")({
  head: () => ({ meta: [{ title: "Publicações — MiauCraft" }] }),
  component: Feed,
});

const MAX_POLL_OPTIONS = 4;

function Feed() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [editorKey, setEditorKey] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [poll, setPoll] = useState<string[] | null>(null);
  const [tab, setTab] = useState<"all" | "following" | "saved">("all");
  // A draft being continued: its id, its saved image and the text the editor starts with.
  const [draftId, setDraftId] = useState<string | null>(null);
  const [draftImage, setDraftImage] = useState<string | null>(null);
  const [initial, setInitial] = useState("");
  const [showDrafts, setShowDrafts] = useState(false);

  const drafts = useQuery({
    queryKey: ["drafts", me?.id],
    enabled: !!me,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("post_drafts")
        .select("id, content, image_url, poll_options, updated_at")
        .eq("author_id", me!.id)
        .order("updated_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

  const reset = () => {
    setText("");
    setInitial("");
    setEditorKey((k) => k + 1);
    setFile(null);
    setPoll(null);
    setDraftId(null);
    setDraftImage(null);
  };

  const saveDraft = useMutation({
    mutationFn: async () => {
      if (!me) return;
      const typed = plainText(text).trim();
      const options = poll ? poll.map((o) => o.trim()).filter(Boolean) : [];
      if (!typed && !file && !draftImage && options.length === 0) throw new Error("Escreva algo antes de guardar o rascunho.");
      const image_url = file ? await uploadImage(me.id, file) : draftImage;
      const row = { content: typed ? text : "", image_url, poll_options: options, updated_at: new Date().toISOString() };
      const { error } = draftId
        ? await supabase.from("post_drafts").update(row).eq("id", draftId)
        : await supabase.from("post_drafts").insert({ ...row, author_id: me.id });
      if (error) throw new Error("Não foi possível guardar o rascunho.");
    },
    onSuccess: () => {
      reset();
      toast.success("Rascunho guardado. Só você vê.");
      qc.invalidateQueries({ queryKey: ["drafts"] });
    },
    onError: (e) => toast.error(e.message),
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
    onError: (e) => toast.error(e.message),
  });

  const following = useQuery({
    queryKey: ["following-ids", me?.id],
    enabled: !!me && tab === "following",
    queryFn: async () => {
      const { data, error } = await supabase.from("follows").select("following_id").eq("follower_id", me!.id).limit(1000);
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
      if (!typed && !file && !draftImage) throw new Error("Escreva algo ou escolha uma imagem.");
      if (typed.length > POST_MAX_CHARS) throw new Error(`O texto pode ter no máximo ${POST_MAX_CHARS} letras.`);
      const image_url = file ? await uploadImage(me.id, file) : draftImage;
      const { data, error } = await supabase
        .from("posts")
        .insert({ author_id: me.id, content: typed ? text : "", image_url })
        .select("id")
        .single();
      if (error) throw error;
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
    onError: (e) => toast.error(e.message),
  });

  const letters = plainText(text).trim().length;
  const chip = "flex cursor-pointer items-center gap-2 rounded-full border border-input px-3 py-1.5 text-sm font-semibold hover:bg-muted";

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="title-marker text-3xl font-bold">Publicações</h1>
        <Button variant="gold" asChild>
          <Link to="/quizzes">
            <Gamepad2 /> Quizzes
          </Link>
        </Button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
        className="space-y-3 rounded-sm border border-border bg-card p-4 shadow-block"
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
            <ImagePlus className="size-4" /> Imagem
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <button
            type="button"
            aria-pressed={!!poll}
            className={cn(chip, poll && "border-primary bg-accent text-accent-foreground")}
            onClick={() => setPoll(poll ? null : ["", ""])}
          >
            <BarChart3 className="size-4" /> Enquete
          </button>
          {file && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              {file.name}
              <button type="button" onClick={() => setFile(null)} aria-label="Remover imagem">
                <X className="size-3" />
              </button>
            </span>
          )}
          {!file && draftImage && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              Imagem do rascunho
              <button type="button" onClick={() => setDraftImage(null)} aria-label="Remover imagem do rascunho">
                <X className="size-3" />
              </button>
            </span>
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
                      setDraftId(d.id);
                      setDraftImage(d.image_url);
                      setFile(null);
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
                    onClick={() => removeDraft.mutate(d.id)}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <div className="flex gap-2">
        {(
          [
            ["all", "Todos"],
            ["following", "Seguindo"],
            ["saved", "Salvos"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            aria-pressed={tab === value}
            onClick={() => setTab(value)}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-bold",
              tab === value ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-accent",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "all" ? (
        <PostList emptyText="Ainda não há publicações. Seja a primeira pessoa a postar!" />
      ) : tab === "saved" ? (
        <PostList saved emptyText="Você ainda não salvou nenhuma publicação. Toque em “Salvar” em uma publicação para guardá-la aqui." />
      ) : following.data ? (
        <PostList
          authorIds={following.data}
          emptyText="Nada por aqui ainda. Siga outras pessoas para ver as publicações delas."
        />
      ) : (
        <p className="text-muted-foreground">Carregando…</p>
      )}
    </div>
  );
}
