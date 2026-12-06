import { Paperclip } from "lucide-react";
import { useSignedUrl } from "@/lib/media";

/** File attached to a support request: a link to open it, plus a player when it is a video. */
export function AttachmentLink({ path, name }: { path: string; name: string }) {
  const url = useSignedUrl(path);
  const video = /\.(mp4|webm|mov)$/i.test(path);
  return (
    <div className="space-y-2">
      {video && url && (
        <video src={url} controls preload="metadata" className="max-h-80 w-full rounded-sm border-2 border-border bg-muted" />
      )}
    <a
      href={url ?? undefined}
      target="_blank"
      rel="noreferrer"
      className="flex w-fit max-w-full items-center gap-2 rounded-full border-2 border-border bg-background px-3 py-1 text-sm font-bold hover:border-primary"
    >
      <Paperclip className="size-4 shrink-0" />
      <span className="truncate">{name || "Arquivo anexado"}</span>
    </a>
    </div>
  );
}
