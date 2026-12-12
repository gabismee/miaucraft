import { useMutation } from "@tanstack/react-query";
import { Mic } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { VoiceRecorder } from "@/components/voice-message";
import { saveCommentAudio } from "@/lib/audio";
import { friendlyError } from "@/lib/errors";

/** Shared by post, quiz and wiki comments; a reply gets its own recorder. */
export function CommentAudio({ userId, onSave, disabled = false }: {
  userId: string;
  onSave: (audio: { audio_url: string; audio_seconds: number }) => Promise<void>;
  disabled?: boolean;
}) {
  const [recording, setRecording] = useState(false);
  const send = useMutation({
    mutationFn: (take: { blob: Blob; seconds: number }) => saveCommentAudio(userId, take, onSave),
    onSuccess: () => setRecording(false),
    onError: (error) => toast.error(friendlyError(error)),
  });
  if (recording) return <VoiceRecorder onSend={(take) => send.mutate(take)} onClose={() => setRecording(false)} sending={send.isPending} />;
  return <Button type="button" variant="ghost" size="icon" aria-label="Gravar áudio no comentário" title="Gravar áudio" disabled={disabled} onClick={() => setRecording(true)}><Mic className="size-4" /></Button>;
}