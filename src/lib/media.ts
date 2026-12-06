import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const BUCKET = "media";
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
/** Animated GIFs are heavier than photos, so they get more room. */
export const MAX_GIF_BYTES = 15 * 1024 * 1024;

/** The picture behind a profile is loaded on every visit, so it stays small (GIF included). */
export const MAX_BACKGROUND_BYTES = 5 * 1024 * 1024;

/** Uploads an image into the member's own folder and returns its storage path. */
export async function uploadImage(userId: string, file: File, maxBytes?: number): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Envie apenas imagens.");
  if (maxBytes !== undefined) {
    if (file.size > maxBytes) throw new Error(`A imagem precisa ter no máximo ${Math.round(maxBytes / 1024 / 1024)} MB.`);
  } else if (file.type === "image/gif") {
    if (file.size > MAX_GIF_BYTES) throw new Error("O GIF precisa ter no máximo 15 MB.");
  } else if (file.size > MAX_IMAGE_BYTES) throw new Error("A imagem precisa ter no máximo 5 MB.");
  const ext = (file.name.split(".").pop() ?? "png").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${userId}/${crypto.randomUUID()}.${ext || "png"}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type });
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
