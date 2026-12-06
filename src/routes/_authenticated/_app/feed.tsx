import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ImagePlus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PostList } from "@/components/post-list";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { uploadImage } from "@/lib/media";
import { useMe } from "@/lib/me";

export const Route = createFileRoute("/_authenticated/_app/feed")({
  head: () => ({ meta: [{ title: "Publicações — SmiauP" }] }),
  component: Feed,
});

function Feed() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const create = useMutation({
    mutationFn: async () => {
      if (!me) return;
      if (!text.trim() && !file) throw new Error("Escreva algo ou escolha uma imagem.");
      const image_url = file ? await uploadImage(me.id, file) : null;
      const { error } = await supabase.from("posts").insert({ author_id: me.id, content: text.trim(), image_url });
      if (error) throw error;
    },
    onSuccess: () => {
      setText("");
      setFile(null);
      qc.invalidateQueries({ queryKey: ["posts"] });
    },
    onError: (e) => toast.error(e.message),
  });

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
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="O que você construiu hoje?"
          maxLength={2000}
          rows={3}
        />
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex cursor-pointer items-center gap-2 rounded-full border-2 border-input px-3 py-1.5 text-sm font-semibold hover:bg-muted">
            <ImagePlus className="size-4" /> Imagem
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          {file && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              {file.name}
              <button type="button" onClick={() => setFile(null)} aria-label="Remover imagem">
                <X className="size-3" />
              </button>
            </span>
          )}
          <Button type="submit" className="ml-auto" disabled={create.isPending}>
            {create.isPending ? "Publicando…" : "Publicar"}
          </Button>
        </div>
      </form>
      <PostList emptyText="Ainda não há publicações. Seja a primeira pessoa a postar!" />
    </div>
  );
}
