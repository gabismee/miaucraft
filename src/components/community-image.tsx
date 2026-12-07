import { Users } from "lucide-react";
import { useSignedUrl } from "@/lib/media";
import { cn } from "@/lib/utils";

/** Community picture, or a soft icon when it has none. */
export function CommunityImage({ path, name, className }: { path: string | null; name: string; className?: string }) {
  const url = useSignedUrl(path);
  return url ? (
    <img loading="lazy" decoding="async" src={url} alt={`Imagem da comunidade ${name}`} className={cn("size-14 shrink-0 rounded-sm border border-border object-cover", className)} />
  ) : (
    <span className={cn("icon-blob size-14", className)}>
      <Users className="size-6" />
    </span>
  );
}
