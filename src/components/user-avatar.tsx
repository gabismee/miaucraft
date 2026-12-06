import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useSignedUrl } from "@/lib/media";
import { cn } from "@/lib/utils";

export type Author = { id: string; display_name: string; avatar_url: string | null } | null;

export function UserAvatar({
  name,
  path,
  className,
}: {
  name: string;
  path: string | null;
  className?: string;
}) {
  const url = useSignedUrl(path);
  return (
    <Avatar className={cn("size-9 rounded-sm border border-border", className)}>
      {url ? <AvatarImage src={url} alt={name} className="object-cover" /> : null}
      <AvatarFallback className="rounded-sm bg-secondary font-display text-secondary-foreground">
        {name.slice(0, 1).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );
}

export function timeAgo(iso: string) {
  return formatDistanceToNow(new Date(iso), { addSuffix: true, locale: ptBR });
}

export function AuthorLine({ author, at }: { author: Author; at: string }) {
  const name = author?.display_name ?? "Jogador";
  return (
    <div className="flex items-center gap-2">
      <UserAvatar name={name} path={author?.avatar_url ?? null} />
      <div className="min-w-0 leading-tight">
        <p className="truncate text-sm font-semibold">{name}</p>
        <p className="text-xs text-muted-foreground">{timeAgo(at)}</p>
      </div>
    </div>
  );
}

export function StoredImage({ path, alt }: { path: string; alt: string }) {
  const url = useSignedUrl(path);
  if (!url) return <div className="h-48 w-full animate-pulse rounded-sm bg-muted" />;
  return <img src={url} alt={alt} className="max-h-[32rem] w-full rounded-sm border border-border object-contain" />;
}
