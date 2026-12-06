import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { BarChart3, ImagePlus, Plus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PostList } from "@/components/post-list";
import { RichEditor } from "@/components/rich-text";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { uploadImage } from "@/lib/media";
import { useMe } from "@/lib/me";
import { plainText, POST_MAX_CHARS } from "@/lib/rich-text";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_app/feed")({
  head: () => ({ meta: [{ title: "Publicações — SmiauP" }] }),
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
  const [tab, setTab] = useState<"all" | "following">("all");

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
      if (!typed && !file) throw new Error("Escreva algo ou escolha uma imagem.");
      if (typed.length > POST_MAX_CHARS) throw new Error(`O texto pode ter no máximo ${POST_MAX_CHARS} letras.`);
      const image_url = file ? await uploadImage(me.id, file) : null;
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
    },
    onSuccess: () => {
      setText("");
      setEditorKey((k) => k + 1);
      setFile(null);
      setPoll(null);
      qc.invalidateQueries({ queryKey: ["posts"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const letters = plainText(text).trim().length;
  const chip = "flex cursor-pointer items-center gap-2 rounded-full border-2 border-input px-3 py-1.5 text-sm font-semibold hover:bg-muted";

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="title-marker text-3xl font-bold">Publicações</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
        className="space-y-3 rounded-sm border-2 border-border bg-card p-4 shadow-block"
      >
        <RichEditor
          key={editorKey}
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
          <Button type="submit" className="ml-auto" disabled={create.isPending || letters > POST_MAX_CHARS}>
            {create.isPending ? "Publicando…" : "Publicar"}
          </Button>
        </div>
      </form>
      <div className="flex gap-2">
        {(
          [
            ["all", "Todos"],
            ["following", "Seguindo"],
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
