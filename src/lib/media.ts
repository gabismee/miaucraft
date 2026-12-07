import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const BUCKET = "media";
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
/** Animated GIFs are heavier than photos, so they get more room. */
export const MAX_GIF_BYTES = 15 * 1024 * 1024;

/** The picture behind a profile is loaded on every visit, so it stays small (GIF included). */
export const MAX_BACKGROUND_BYTES = 5 * 1024 * 1024;

/** Longest side kept when a photo is shrunk before upload. */
export const MAX_IMAGE_SIDE = 1920;

/** The size a picture is stored at: never enlarged, longest side capped, proportions kept. */
export function fitWithin(width: number, height: number, maxSide = MAX_IMAGE_SIDE) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** GIFs and other moving pictures would lose their animation if redrawn. */
export async function isAnimated(file: File): Promise<boolean> {
  if (file.type === "image/gif") return true;
  if (file.type !== "image/webp" && file.type !== "image/png") return false;
  const head = new TextDecoder("latin1").decode(await file.slice(0, 512).arrayBuffer());
  return head.includes("ANIM") || head.includes("acTL");
}

/**
 * Shrinks a still photo to a lighter WebP so pages load fast. Anything that cannot be redrawn
 * (GIFs, odd formats, old browsers) is returned untouched, as is a photo that would not get smaller.
 */
export async function shrinkImage(file: File, maxSide = MAX_IMAGE_SIDE): Promise<File> {
  try {
    if (typeof createImageBitmap !== "function" || typeof document === "undefined") return file;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || (await isAnimated(file))) return file;
    const bitmap = await createImageBitmap(file);
    const { width, height } = fitWithin(bitmap.width, bitmap.height, maxSide);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
    if (!blob || blob.type !== "image/webp" || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" });
  } catch {
    return file;
  }
}

/** Uploads an image into the member's own folder and returns its storage path. */
export async function uploadImage(userId: string, picked: File, maxBytes?: number): Promise<string> {
  if (!picked.type.startsWith("image/")) throw new Error("Envie apenas imagens.");
  const file = await shrinkImage(picked);
  if (maxBytes !== undefined) {
    if (file.size > maxBytes) throw new Error(`A imagem precisa ter no máximo ${Math.round(maxBytes / 1024 / 1024)} MB.`);
  } else if (file.type === "image/gif") {
    if (file.size > MAX_GIF_BYTES) throw new Error("O GIF precisa ter no máximo 15 MB.");
  } else if (file.size > MAX_IMAGE_BYTES) throw new Error("A imagem precisa ter no máximo 5 MB.");
  const ext = (file.name.split(".").pop() ?? "png").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${userId}/${crypto.randomUUID()}.${ext || "png"}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) throw error;
  return path;
}

const FILE_TYPES = ["application/pdf", "text/plain"];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

/** Uploads an image, video, PDF or text file (support attachments) and returns its storage path. */
export async function uploadFile(userId: string, file: File): Promise<string> {
  const video = VIDEO_TYPES.includes(file.type);
  if (!video && !file.type.startsWith("image/") && !FILE_TYPES.includes(file.type))
    throw new Error("Envie uma imagem, um vídeo (MP4, WebM ou MOV), um PDF ou um arquivo de texto (.txt).");
  if (video && file.size > MAX_VIDEO_BYTES) throw new Error("O vídeo precisa ter no máximo 50 MB.");
  if (!video && file.size > MAX_IMAGE_BYTES) throw new Error("O arquivo precisa ter no máximo 5 MB.");
  const ext = (file.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${userId}/${crypto.randomUUID()}.${ext || "bin"}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type });
  if (error) throw error;
  return path;
}

/** Images are private: turn a stored path into a temporary viewing link. */
export function useSignedUrl(path: string | null | undefined) {
  const { data } = useQuery({
    queryKey: ["signed-url", path],
    enabled: !!path,
    staleTime: 50 * 60 * 1000,
    gcTime: 55 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path!, 3600);
      if (error) return null;
      return data.signedUrl;
    },
  });
  return data ?? null;
}
