import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bookmark, BookmarkCheck, Info, Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { confirmAction } from "@/components/confirm";
import { Loading } from "@/components/loading";
import { MemberName } from "@/components/member-name";
import { AdminCrown } from "@/components/role-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { UserAvatar } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { isAnimated, useSignedUrl } from "@/lib/media";
import { useMe } from "@/lib/me";
import {
  canDeleteSticker,
  centerSquare,
  clampCrop,
  MAX_STICKER_NAME,
  savedByLabel,
  useCreateSticker,
  useDeleteSticker,
  useMyStickers,
  useSaveSticker,
  zoomCrop,
  type Crop,
} from "@/lib/stickers";
import { cn } from "@/lib/utils";

/** A sticker is always drawn as a square, whatever the shape of the file (GIFs are cropped on screen). */
export function StickerImage({ path, className, name }: { path: string; className?: string; name?: string }) {
  const url = useSignedUrl(path);
  if (!url) return <span className={cn("block aspect-square animate-pulse rounded-md bg-muted", className)} />;
  return <img loading="lazy" decoding="async" src={url} alt={name || "Sticker"} title={name || undefined} className={cn("block aspect-square rounded-md object-cover", className)} />;
}

/** The "+" of the chat: the member's saved stickers, ready to send, and where new ones are created. */
export function StickerPicker({ onPick, onDetails, disabled }: { onPick: (id: string) => void; onDetails: (id: string) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<File | null>(null);
  const { data: me } = useMe();
  const mine = useMyStickers(open);
  const save = useSaveSticker();
  const remove = useDeleteSticker();
  return (
    <>
    <StickerCreateDialog file={draft} onClose={() => setDraft(null)} />
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Stickers"
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-full border border-input hover:bg-muted",
            open && "border-primary bg-accent text-accent-foreground",
          )}
        >
          <Plus className="size-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" side="top" className="w-72 space-y-2 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="font-display text-base font-bold">Stickers</p>
          <label
            className={cn(
              "flex cursor-pointer items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground hover:opacity-90",
            )}
          >
            <Plus className="size-3.5" /> Criar sticker
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setOpen(false);
                setDraft(file);
              }}
            />
          </label>
        </div>
        <p className="text-xs text-muted-foreground">Toque para enviar. Use a lixeira para excluir um sticker seu, ou o X para tirar dos salvos.</p>
        {mine.isLoading && <Loading />}
        {mine.isSuccess && mine.data.length === 0 && (
          <p className="py-4 text-center text-sm text-muted-foreground">
            Você ainda não tem stickers. Crie um, ou toque em um sticker do chat para salvar.
          </p>
        )}
        <ul className="grid max-h-64 grid-cols-4 gap-2 overflow-y-auto">
          {mine.data?.map((s) => (
            <li key={s.id} className="relative">
              <button
                type="button"
                aria-label="Enviar sticker"
                disabled={disabled}
                onClick={() => {
                  onPick(s.id);
                  setOpen(false);
                }}
                className="block w-full rounded-md transition-transform hover:scale-105 disabled:opacity-50"
              >
                <StickerImage path={s.image_url} name={s.name} className="w-full" />
              </button>
              <button
                type="button"
                aria-label="Detalhes do sticker"
                onClick={() => {
                  setOpen(false);
                  onDetails(s.id);
                }}
                className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground"
              >
                <Info className="size-3" />
              </button>
              {canDeleteSticker(me?.id, s) ? (
                <button
                  type="button"
                  aria-label={`Excluir sticker ${s.name}`.trim()}
                  title="Excluir sticker"
                  disabled={remove.isPending}
                  onClick={() => {
                    setOpen(false);
                    void confirmAction("Excluir este sticker?", "Ele some para todo mundo, inclusive das mensagens onde foi usado.").then((ok) => {
                      if (ok) remove.mutate(s.id);
                    });
                  }}
                  className="absolute -top-1 -left-1 flex size-5 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-3" />
                </button>
              ) : (
                <button
                  type="button"
                  aria-label={`Tirar ${s.name || "sticker"} dos meus stickers`}
                  title="Tirar dos meus stickers"
                  disabled={save.isPending}
                  onClick={() => save.mutate({ id: s.id, save: false })}
                  className="absolute -top-1 -left-1 flex size-5 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              )}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
    </>
  );
}

const FRAME = 256;

/** Step between picking the picture and saving: drag and zoom the 1:1 cut, then name the sticker. */
function StickerCreateDialog({ file, onClose }: { file: File | null; onClose: () => void }) {
  const create = useCreateSticker();
  const [url, setUrl] = useState<string | null>(null);
  const [animated, setAnimated] = useState(false);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [crop, setCrop] = useState<Crop | null>(null);
  const [zoom, setZoom] = useState(1);
  const [name, setName] = useState("");
  const drag = useRef<{ px: number; py: number; crop: Crop } | null>(null);

  useEffect(() => {
    setSize(null);
    setCrop(null);
    setZoom(1);
    setName("");
    setAnimated(false);
    if (!file) {
      setUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    let alive = true;
    void isAnimated(file).then((a) => alive && setAnimated(a || !/^image\/(jpeg|png|webp)$/.test(file.type)));
    return () => {
      alive = false;
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  const scale = crop ? FRAME / crop.side : 1;
  const canCrop = !animated && !!size && !!crop;
  return (
    <Dialog open={!!file} onOpenChange={(o) => !o && !create.isPending && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Criar sticker</DialogTitle>
          <DialogDescription>
            {animated
              ? "GIF mantém a animação e fica centralizado no quadrado. Até 2 MB."
              : "Arraste a imagem e use o zoom para escolher o corte quadrado."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!file) return;
            create.mutate({ file, name, ...(canCrop && crop ? { crop } : {}) }, { onSuccess: onClose });
          }}
        >
          <div
            className="relative mx-auto touch-none overflow-hidden rounded-md border border-border bg-muted select-none"
            style={{ width: FRAME, height: FRAME, cursor: canCrop ? "grab" : "default" }}
            onPointerDown={(e) => {
              if (!canCrop || !crop) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { px: e.clientX, py: e.clientY, crop };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || !size) return;
              const k = d.crop.side / FRAME;
              setCrop(clampCrop(size.w, size.h, { side: d.crop.side, x: d.crop.x - (e.clientX - d.px) * k, y: d.crop.y - (e.clientY - d.py) * k }));
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
          >
            {url && (
              <img
                src={url}
                alt="Prévia do sticker"
                draggable={false}
                onLoad={(e) => {
                  const w = e.currentTarget.naturalWidth;
                  const h = e.currentTarget.naturalHeight;
                  setSize({ w, h });
                  setCrop(centerSquare(w, h));
                }}
                className={cn("pointer-events-none max-w-none", !canCrop && "size-full object-cover")}
                style={
                  canCrop && size && crop
                    ? { position: "absolute", width: size.w * scale, height: size.h * scale, left: -crop.x * scale, top: -crop.y * scale }
                    : undefined
                }
              />
            )}
          </div>
          {canCrop && size && crop && (
            <div className="space-y-1">
              <label className="text-xs font-semibold text-muted-foreground" id="sticker-zoom">Zoom</label>
              <Slider
                aria-labelledby="sticker-zoom"
                min={1}
                max={4}
                step={0.01}
                value={[zoom]}
                onValueChange={([z]) => {
                  if (z === undefined) return;
                  setZoom(z);
                  setCrop(zoomCrop(size.w, size.h, crop, z));
                }}
              />
            </div>
          )}
          <div className="space-y-1">
            <label htmlFor="sticker-name" className="text-xs font-semibold text-muted-foreground">Nome do sticker</label>
            <Input
              id="sticker-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={MAX_STICKER_NAME}
              placeholder="Ex.: gatinha minerando"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" disabled={create.isPending} onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={create.isPending || name.trim().length < 1 || !size}>
              {create.isPending ? "Salvando…" : "Salvar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Opened by touching a sticker: who created it, how many members saved it, and the button to save it. */
export function StickerDialog({ stickerId, onClose }: { stickerId: string | null; onClose: () => void }) {
  const { data: me } = useMe();
  const save = useSaveSticker();
  const remove = useDeleteSticker();
  const detail = useQuery({
    queryKey: ["stickers", "detail", stickerId],
    enabled: !!stickerId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("stickers")
        .select(
          "id, image_url, name, saves_count, author_id, author:profiles!stickers_author_id_fkey(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font), sticker_saves(user_id)",
        )
        .eq("id", stickerId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const s = detail.data;
  const saved = !!s && s.sticker_saves.length > 0;
  const canDelete = !!s && canDeleteSticker(me?.id, s);
  return (
    <Dialog open={!!stickerId} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xs">
        <DialogHeader>
          <DialogTitle>{s?.name || "Sticker"}</DialogTitle>
          <DialogDescription>{s ? savedByLabel(s.saves_count) : detail.isLoading ? "Carregando…" : "Este sticker foi apagado."}</DialogDescription>
        </DialogHeader>
        {s && (
          <div className="space-y-4">
            <StickerImage path={s.image_url} name={s.name} className="mx-auto w-48" />
            <Link
              to="/membro/$userId"
              params={{ userId: s.author_id }}
              onClick={onClose}
              className="flex items-center gap-3 rounded-md p-2 hover:bg-muted"
            >
              <UserAvatar name={s.author?.display_name ?? "Jogador"} path={s.author?.avatar_url ?? null} frame={s.author?.avatar_frame ?? null} className="size-10 rounded-full" />
              <span className="min-w-0">
                <span className="block text-xs text-muted-foreground">Criado por</span>
                <span className="flex items-center gap-1 text-sm font-bold">
                  <MemberName profile={s.author} className="truncate" /> <AdminCrown userId={s.author_id} />
                </span>
              </span>
            </Link>
            <Button
              className="w-full"
              variant={saved ? "outline" : "default"}
              disabled={save.isPending}
              onClick={() => save.mutate({ id: s.id, save: !saved })}
            >
              {saved ? (<><BookmarkCheck /> Tirar dos meus stickers</>) : (<><Bookmark /> Salvar sticker</>)}
            </Button>
            {canDelete && (
              <Button
                className="w-full text-destructive hover:text-destructive"
                variant="ghost"
                disabled={remove.isPending}
                onClick={() => {
                  void confirmAction("Excluir este sticker?", "Ele some para todo mundo, inclusive das mensagens onde foi usado.").then((ok) => {
                    if (ok) remove.mutate(s.id, { onSuccess: onClose });
                  });
                }}
              >
                <Trash2 /> Excluir sticker
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
