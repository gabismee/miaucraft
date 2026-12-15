import { MemberName } from "@/components/member-name";
import { Loading } from "@/components/loading";
import { friendlyError } from "@/lib/errors";
import { confirmAction } from "@/components/confirm";
import { AdminCrown } from "@/components/role-badge";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Heart, ImagePlus, MessageCircle, Send, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { LikeButton } from "@/components/like-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AuthorLine, timeAgo, UserAvatar } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { GALLERY_CAPTION_MAX, GALLERY_COMMENT_MAX } from "@/lib/gallery";
import { uploadImage, useSignedUrl } from "@/lib/media";
import { useMe } from "@/lib/me";
import { canModerate } from "@/lib/permissions";

export const Route = createFileRoute("/_authenticated/_app/galeria")({
  head: () => ({ meta: [
    { title: "Galeria — MiauCraft" },
    { name: "description", content: "Compartilhe e comente imagens dos servidores do MiauCraft." },
    { property: "og:title", content: "Galeria — MiauCraft" },
    { property: "og:description", content: "Compartilhe e comente imagens dos servidores do MiauCraft." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Gallery,
});

const onError = (e: Error) => toast.error(friendlyError(e));

function useGallery() {
  return useQuery({
    queryKey: ["gallery"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("gallery_images")
        .select(
          "id, image_url, caption, created_at, author_id, author:profiles!gallery_images_author_id_fkey(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font), likes:gallery_likes(user_id), comments:gallery_comments(id)",
        )
        .order("created_at", { ascending: false })
        .limit(120);
      if (error) throw error;
      return data;
    },
  });
}
type Picture = NonNullable<ReturnType<typeof useGallery>["data"]>[number];

function useLike(picture: Picture) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const liked = !!me && picture.likes.some((l) => l.user_id === me.id);
  const toggle = useMutation({
    mutationFn: async () => {
      if (!me) return;
      const { error } = liked
        ? await supabase.from("gallery_likes").delete().eq("image_id", picture.id).eq("user_id", me.id)
        : await supabase.from("gallery_likes").insert({ image_id: picture.id, user_id: me.id });
      if (error) throw new Error("Não foi possível curtir agora. Tente de novo.");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["gallery"] }),
    onError,
  });
  return { liked, toggle };
}

function Composer() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const post = useMutation({
    mutationFn: async () => {
      if (!me || !file) return;
      const path = await uploadImage(me.id, file);
      const { error } = await supabase.from("gallery_images").insert({ author_id: me.id, image_url: path, caption: caption.trim() });
      if (error) throw new Error("Não foi possível postar a imagem.");
    },
    onSuccess: () => {
      toast.success("Imagem postada na galeria!");
      setFile(null);
      setCaption("");
      qc.invalidateQueries({ queryKey: ["gallery"] });
    },
    onError,
  });

  return (
    <form
      aria-label="Postar imagem na galeria"
      className="space-y-3 rounded-sm border border-border bg-card p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!file) return void toast.error("Escolha uma imagem primeiro.");
        post.mutate();
      }}
    >
      {preview ? (
        <div className="relative w-fit">
          <img loading="lazy" decoding="async" src={preview} alt="Imagem escolhida" className="max-h-56 rounded-sm border border-border object-contain" />
          <button
            type="button"
            aria-label="Tirar a imagem"
            onClick={() => setFile(null)}
            className="absolute top-1 right-1 rounded-full bg-card/90 p-1 text-foreground hover:text-destructive"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : (
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-sm border border-dashed border-input px-4 py-8 text-center text-sm font-semibold text-muted-foreground hover:bg-muted">
          <ImagePlus className="size-6" />
          Escolher imagem
          <span className="text-xs font-normal">Imagem de até 5 MB ou GIF de até 15 MB</span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              e.target.value = "";
            }}
          />
        </label>
      )}
      <div>
        <Textarea
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          maxLength={GALLERY_CAPTION_MAX}
          rows={2}
          placeholder="Legenda (opcional)"
          aria-label="Legenda"
        />
        <p className="mt-1 text-right text-xs text-muted-foreground">
          {caption.length}/{GALLERY_CAPTION_MAX}
        </p>
      </div>
      <Button type="submit" disabled={post.isPending || !file}>
        <ImagePlus /> {post.isPending ? "Postando…" : "Postar na galeria"}
      </Button>
    </form>
  );
}

function Thumb({ picture, onOpen }: { picture: Picture; onOpen: () => void }) {
  const url = useSignedUrl(picture.image_url);
  const name = picture.author?.display_name ?? "Jogador";
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Abrir imagem de ${name}`}
      className="group relative block aspect-square overflow-hidden rounded-sm border border-border bg-muted text-left hover:border-primary"
    >
      {url && (
        <img
          src={url}
          alt={picture.caption || `Imagem postada por ${name}`}
          loading="lazy"
          className="size-full object-cover transition-transform group-hover:scale-105"
        />
      )}
      <span className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-card/90 px-2 py-1 text-xs font-bold">
        <MemberName profile={picture.author} className="min-w-0 flex-1 truncate" />
        <span className="flex items-center gap-0.5 text-muted-foreground">
          <Heart className="size-3" /> {picture.likes.length}
        </span>
        <span className="flex items-center gap-0.5 text-muted-foreground">
          <MessageCircle className="size-3" /> {picture.comments.length}
        </span>
      </span>
    </button>
  );
}

function Comments({ imageId }: { imageId: string }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const comments = useQuery({
    queryKey: ["gallery-comments", imageId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("gallery_comments")
        .select("id, content, created_at, author_id, author:profiles!gallery_comments_author_id_fkey(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font)")
        .eq("image_id", imageId)
        .order("created_at")
        .limit(300);
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["gallery-comments", imageId] });
    qc.invalidateQueries({ queryKey: ["gallery"] });
  };
  const add = useMutation({
    mutationFn: async () => {
      const content = text.trim();
      if (!me || !content) return;
      const { error } = await supabase.from("gallery_comments").insert({ image_id: imageId, author_id: me.id, content });
      if (error) throw new Error("Não foi possível enviar o comentário.");
    },
    onSuccess: () => {
      setText("");
      refresh();
    },
    onError,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("gallery_comments").delete().eq("id", id);
      if (error) throw new Error("Não foi possível apagar o comentário.");
    },
    onSuccess: refresh,
    onError,
  });

  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {comments.isLoading && <li><Loading /></li>}
        {comments.data?.length === 0 && <li className="text-sm text-muted-foreground">Nenhum comentário ainda.</li>}
        {comments.data?.map((c) => (
          <li key={c.id} className="flex gap-2">
            <UserAvatar name={c.author?.display_name ?? "Jogador"} path={c.author?.avatar_url ?? null} frame={c.author?.avatar_frame ?? null} className="size-7 rounded-full" />
            <div className="min-w-0 flex-1 rounded-sm bg-muted px-3 py-1.5 text-sm">
              <p className="text-xs text-muted-foreground">
                <MemberName profile={c.author} className="font-bold text-foreground" /> <AdminCrown userId={c.author?.id} /> · {timeAgo(c.created_at)}
              </p>
              <p className="whitespace-pre-wrap break-words">{c.content}</p>
            </div>
            {me && (c.author_id === me.id || canModerate(me.role)) && (
              <button
                aria-label="Apagar comentário"
                className="self-start p-1 text-muted-foreground hover:text-destructive"
                onClick={() => {
                  void confirmAction("Apagar este comentário?").then((ok) => { if (ok) remove.mutate(c.id); });
                }}
              >
                <Trash2 className="size-4" />
              </button>
            )}
          </li>
        ))}
      </ul>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate();
        }}
      >
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={GALLERY_COMMENT_MAX}
          placeholder="Escreva um comentário…"
          aria-label="Comentário"
        />
        <Button type="submit" size="icon" aria-label="Enviar comentário" disabled={add.isPending || !text.trim()}>
          <Send />
        </Button>
      </form>
    </div>
  );
}

function PictureDialog({ picture, onClose }: { picture: Picture; onClose: () => void }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const url = useSignedUrl(picture.image_url);
  const { liked, toggle } = useLike(picture);
  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("gallery_images").delete().eq("id", picture.id);
      if (error) throw new Error("Não foi possível apagar a imagem.");
    },
    onSuccess: () => {
      toast.success("Imagem apagada.");
      qc.invalidateQueries({ queryKey: ["gallery"] });
      onClose();
    },
    onError,
  });
  const canDelete = !!me && (picture.author_id === me.id || canModerate(me.role));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="sr-only">Imagem da galeria</DialogTitle>
          <DialogDescription className="sr-only">Imagem, legenda, curtidas e comentários</DialogDescription>
          <AuthorLine author={picture.author} at={picture.created_at} />
        </DialogHeader>
        {url ? (
          <a href={url} target="_blank" rel="noreferrer">
            <img loading="lazy" decoding="async" src={url} alt={picture.caption || "Imagem da galeria"} className="max-h-[60dvh] w-full rounded-sm border border-border object-contain" />
          </a>
        ) : (
          <div className="h-64 animate-pulse rounded-sm bg-muted" />
        )}
        {picture.caption && <p className="whitespace-pre-wrap break-words">{picture.caption}</p>}
        <div className="flex items-center gap-2">
          <LikeButton liked={liked} count={picture.likes.length} disabled={toggle.isPending} label="imagem" onToggle={() => toggle.mutate()} />
          <span className="flex items-center gap-1.5 px-2 text-sm font-bold text-muted-foreground">
            <MessageCircle className="size-4" /> {picture.comments.length}
          </span>
          {canDelete && (
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto text-muted-foreground hover:text-destructive"
              disabled={remove.isPending}
              onClick={() => {
                void confirmAction("Apagar esta imagem da galeria?").then((ok) => { if (ok) remove.mutate(); });
              }}
            >
              <Trash2 /> Apagar
            </Button>
          )}
        </div>
        <Comments imageId={picture.id} />
      </DialogContent>
    </Dialog>
  );
}

function Gallery() {
  const images = useGallery();
  const [composing, setComposing] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const open = images.data?.find((p) => p.id === openId);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="title-marker text-3xl font-bold">Galeria</h1>
          <p className="mt-1 text-sm text-muted-foreground">Compartilhe imagens legais do nosso servidor</p>
        </div>
        <Button variant={composing ? "outline" : "default"} onClick={() => setComposing((v) => !v)}>
          {composing ? <X /> : <ImagePlus />} {composing ? "Fechar" : "Postar imagem"}
        </Button>
      </div>
      {composing && <Composer />}
      {images.isLoading && <Loading />}
      {images.isError && <p className="text-destructive">Não foi possível carregar a galeria.</p>}
      {images.data?.length === 0 && (
        <p className="rounded-sm border border-border bg-card/60 p-8 text-center text-muted-foreground">
          Ainda não há imagens. Poste a primeira!
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {images.data?.map((p) => (
          <Thumb key={p.id} picture={p} onOpen={() => setOpenId(p.id)} />
        ))}
      </div>
      {open && <PictureDialog picture={open} onClose={() => setOpenId(null)} />}
    </div>
  );
}
