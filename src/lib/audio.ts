import { supabase } from "@/integrations/supabase/client";

/** A recorded chat audio lasts at most this long; recording stops by itself when it gets there. */
export const MAX_AUDIO_SECONDS = 120;
export const MAX_AUDIO_BYTES = 5 * 1024 * 1024;

/** Formats the browser may record in, most widely playable first. */
const RECORD_TYPES = ["audio/mp4;codecs=mp4a.40.2", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];
const EXTENSIONS: Record<string, string> = { "audio/mp4": "m4a", "audio/webm": "webm", "audio/ogg": "ogg", "audio/mpeg": "mp3" };

/** The first recording format this browser supports ("" lets the browser pick). */
export function pickRecordType(isSupported: (type: string) => boolean): string {
  return RECORD_TYPES.find((t) => isSupported(t)) ?? "";
}

/** "audio/webm;codecs=opus" → "audio/webm". */
export const baseAudioType = (type: string) => (type.split(";")[0] ?? "").trim().toLowerCase();

/** Whole seconds stored with an audio: at least 1, never past the limit. */
export function audioSeconds(ms: number): number {
  return Math.min(MAX_AUDIO_SECONDS, Math.max(1, Math.round(ms / 1000)));
}

/** 75 → "1:15". */
export function formatAudioTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Uploads a recorded audio into the member's own folder and returns its storage path. */
export async function uploadAudio(userId: string, blob: Blob): Promise<string> {
  const type = baseAudioType(blob.type);
  const ext = EXTENSIONS[type];
  if (!ext) throw new Error("Este aparelho gravou o áudio em um formato que o chat não aceita.");
  if (blob.size === 0) throw new Error("A gravação ficou vazia. Tente gravar de novo.");
  if (blob.size > MAX_AUDIO_BYTES) throw new Error("O áudio precisa ter no máximo 5 MB.");
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("media").upload(path, blob, { contentType: type, cacheControl: "31536000" });
  if (error) throw error;
  return path;
}

/** Upload only when accepted; remove the file if saving its comment fails. */
export async function saveCommentAudio(
  userId: string,
  take: { blob: Blob; seconds: number },
  save: (audio: { audio_url: string; audio_seconds: number }) => Promise<void>,
): Promise<void> {
  if (!Number.isInteger(take.seconds) || take.seconds < 1 || take.seconds > MAX_AUDIO_SECONDS)
    throw new Error("O áudio precisa ter entre 1 segundo e 2 minutos.");
  const path = await uploadAudio(userId, take.blob);
  try {
    await save({ audio_url: path, audio_seconds: take.seconds });
  } catch (error) {
    await supabase.storage.from("media").remove([path]);
    throw error;
  }
}
