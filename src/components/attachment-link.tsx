import { Paperclip } from "lucide-react";
import { useSignedUrl } from "@/lib/media";

/** Link that opens a file attached to a support request. */
export function AttachmentLink({ path, name }: { path: string; name: string }) {
  const url = useSignedUrl(path);
  return (
    <a
      href={url ?? undefined}
      target="_blank"
      rel="noreferrer"
      className="flex w-fit max-w-full items-center gap-2 rounded-full border-2 border-border bg-background px-3 py-1 text-sm font-bold hover:border-primary"
    >
      <Paperclip className="size-4 shrink-0" />
      <span className="truncate">{name || "Arquivo anexado"}</span>
    </a>
  );
}
