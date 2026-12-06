import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ImagePlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSignedUrl } from "@/lib/media";

export const Route = createFileRoute("/_authenticated/_app/galeria")({
  head: () => ({ meta: [{ title: "Galeria — SmiauP" }] }),
  component: Gallery,
});

function Thumb({ postId, path, name }: { postId: string; path: string; name: string }) {
  const url = useSignedUrl(path);
  return (
    <Link
      to="/publicacao/$postId"
      params={{ postId }}
      className="group relative block aspect-square overflow-hidden rounded-sm border-2 border-border bg-muted shadow-block hover:border-primary"
    >
      {url && (
        <img
          src={url}
          alt={`Imagem publicada por ${name}`}
          loading="lazy"
          className="size-full object-cover transition-transform group-hover:scale-105"
        />
      )}
      <span className="absolute inset-x-0 bottom-0 truncate bg-card/90 px-2 py-1 text-xs font-bold">{name}</span>
    </Link>
  );
}

function Gallery() {
  const images = useQuery({
    queryKey: ["posts", "gallery"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("posts")
        .select("id, image_url, author:profiles!posts_author_id_fkey(display_name)")
        .not("image_url", "is", null)
        .is("repost_of", null)
        .order("created_at", { ascending: false })
        .limit(120);
      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="title-marker text-3xl font-bold">Galeria</h1>
        <Link
          to="/feed"
          className="flex items-center gap-2 rounded-full border-2 border-input bg-card px-4 py-2 text-sm font-bold hover:bg-muted"
        >
          <ImagePlus className="size-4" /> Publicar uma imagem
        </Link>
      </div>
      <p className="text-sm text-muted-foreground">Todas as imagens das publicações, das mais novas para as mais antigas.</p>
      {images.isLoading && <p className="text-muted-foreground">Carregando…</p>}
      {images.data?.length === 0 && (
        <p className="rounded-sm border-2 border-dashed border-border bg-card/60 p-8 text-center text-muted-foreground">
          Ainda não há imagens. Publique a primeira!
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {images.data?.map((p) =>
          p.image_url ? (
            <Thumb key={p.id} postId={p.id} path={p.image_url} name={p.author?.display_name ?? "Jogador"} />
          ) : null,
        )}
      </div>
    </div>
  );
}
