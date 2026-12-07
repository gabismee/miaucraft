import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bookmark, BookmarkCheck, Info, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { confirmAction } from "@/components/confirm";
import { Loading } from "@/components/loading";
import { MemberName } from "@/components/member-name";
import { AdminCrown } from "@/components/role-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { UserAvatar } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { useSignedUrl } from "@/lib/media";
import { useMe } from "@/lib/me";
import { canModerate } from "@/lib/permissions";
import { savedByLabel, useCreateSticker, useDeleteSticker, useMyStickers, useSaveSticker } from "@/lib/stickers";
import { cn } from "@/lib/utils";

/** A sticker is always drawn as a square, whatever the shape of the file (GIFs are cropped on screen). */
export function StickerImage({ path, className }: { path: string; className?: string }) {
  const url = useSignedUrl(path);
  if (!url) return <span className={cn("block aspect-square animate-pulse rounded-md bg-muted", className)} />;
  return <img loading="lazy" decoding="async" src={url} alt="Sticker" className={cn("block aspect-square rounded-md object-cover", className)} />;
}

/** The "+" of the chat: the member's saved stickers, ready to send, and where new ones are created. */
export function StickerPicker({ onPick, onDetails, disabled }: { onPick: (id: string) => void; onDetails: (id: string) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const mine = useMyStickers(open);
  const create = useCreateSticker();
  return (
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
              create.isPending && "pointer-events-none opacity-60",
            )}
          >
            <Plus className="size-3.5" /> {create.isPending ? "Criando…" : "Criar sticker"}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={create.isPending}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) create.mutate(file);
              }}
            />
          </label>
        </div>
        <p className="text-xs text-muted-foreground">Imagem ou GIF de até 2 MB. O sticker fica quadrado.</p>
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
                <StickerImage path={s.image_url} className="w-full" />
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
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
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
          "id, image_url, saves_count, author_id, author:profiles!stickers_author_id_fkey(id, display_name, avatar_url, name_color, name_color_2, name_font), sticker_saves(user_id)",
        )
        .eq("id", stickerId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const s = detail.data;
  const saved = !!s && s.sticker_saves.length > 0;
  const canDelete = !!s && !!me && (s.author_id === me.id || canModerate(me.role));
  return (
    <Dialog open={!!stickerId} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xs">
        <DialogHeader>
          <DialogTitle>Sticker</DialogTitle>
          <DialogDescription>{s ? savedByLabel(s.saves_count) : detail.isLoading ? "Carregando…" : "Este sticker foi apagado."}</DialogDescription>
        </DialogHeader>
        {s && (
          <div className="space-y-4">
            <StickerImage path={s.image_url} className="mx-auto w-48" />
            <Link
              to="/membro/$userId"
              params={{ userId: s.author_id }}
              onClick={onClose}
              className="flex items-center gap-3 rounded-md p-2 hover:bg-muted"
            >
              <UserAvatar name={s.author?.display_name ?? "Jogador"} path={s.author?.avatar_url ?? null} className="size-10 rounded-full" />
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
                  void confirmAction("Apagar este sticker?", "Ele some para todo mundo, inclusive das mensagens onde foi usado.").then((ok) => {
                    if (ok) remove.mutate(s.id, { onSuccess: onClose });
                  });
                }}
              >
                <Trash2 /> Apagar sticker
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
