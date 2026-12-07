import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "./errors";
import { isAnimated, uploadImage } from "./media";
import { useMe } from "./me";

/** Stickers are stored as a square of at most this many pixels a side. */
export const STICKER_SIDE = 512;
/** Stickers load in grids, so even a GIF stays light. */
export const MAX_STICKER_BYTES = 2 * 1024 * 1024;

/** The biggest centred square that fits in a picture. */
export function centerSquare(width: number, height: number) {
  const side = Math.min(width, height);
  return { x: Math.round((width - side) / 2), y: Math.round((height - side) / 2), side };
}

/** "3 membros salvaram" under a sticker. */
export const savedByLabel = (n: number) =>
  n <= 0 ? "Ninguém salvou ainda" : `${n} ${n === 1 ? "membro salvou" : "membros salvaram"}`;

/** Cuts a still picture into a centred square. GIFs keep their animation and are shown cropped instead. */
export async function squareSticker(file: File): Promise<File> {
  try {
    if (typeof createImageBitmap !== "function" || typeof document === "undefined") return file;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || (await isAnimated(file))) return file;
    const bitmap = await createImageBitmap(file);
    const { x, y, side } = centerSquare(bitmap.width, bitmap.height);
    const size = Math.min(side, STICKER_SIDE);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    canvas.getContext("2d")?.drawImage(bitmap, x, y, side, side, 0, 0, size, size);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.9));
    if (!blob || blob.type !== "image/webp") return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" });
  } catch {
    return file;
  }
}

/** The stickers the signed-in member saved, newest first. */
export function useMyStickers(enabled = true) {
  const { data: me } = useMe();
  return useQuery({
    queryKey: ["stickers", "mine", me?.id],
    enabled: !!me && enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sticker_saves")
        .select("created_at, sticker:stickers!inner(id, image_url)")
        .eq("user_id", me!.id)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data.map((r) => r.sticker);
    },
  });
}

/** Turns a picture into a sticker; the database saves it for its creator right away. */
export function useCreateSticker() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      if (!me) return;
      const image_url = await uploadImage(me.id, await squareSticker(file), MAX_STICKER_BYTES);
      const { error } = await supabase.from("stickers").insert({ author_id: me.id, image_url });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Sticker criado e salvo nos seus stickers.");
      qc.invalidateQueries({ queryKey: ["stickers"] });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });
}

/** Save a sticker to use it in the chats, or take it out of the saved ones. */
export function useSaveSticker() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; save: boolean }) => {
      if (!me) return;
      const { error } = v.save
        ? await supabase.from("sticker_saves").insert({ sticker_id: v.id, user_id: me.id })
        : await supabase.from("sticker_saves").delete().eq("sticker_id", v.id).eq("user_id", me.id);
      if (error && error.code !== "23505") throw error;
    },
    onSuccess: (_d, v) => {
      toast.success(v.save ? "Sticker salvo. Ele já aparece no + do chat." : "Sticker tirado dos seus salvos.");
      qc.invalidateQueries({ queryKey: ["stickers"] });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });
}

/** Who created the sticker (or the moderation) erases it for everybody. */
export function useDeleteSticker() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("stickers").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Sticker apagado.");
      qc.invalidateQueries({ queryKey: ["stickers"] });
      qc.invalidateQueries({ queryKey: ["messages"] });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });
}
