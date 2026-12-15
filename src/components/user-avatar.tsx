import { MemberName } from "@/components/member-name";
import { Link } from "@tanstack/react-router";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { AdminCrown } from "@/components/role-badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useSignedUrl } from "@/lib/media";
import { avatarFrame } from "@/lib/avatar-frames";
import type { NameLook } from "@/lib/name-style";
import { cn } from "@/lib/utils";

export type Author = ({ id: string; display_name: string; avatar_url: string | null; avatar_frame?: string | null } & NameLook) | null;

export function UserAvatar({
  name,
  path,
  frame,
  className,
}: {
  name: string;
  path: string | null;
  frame?: string | null;
  className?: string;
}) {
  const url = useSignedUrl(path);
  const selectedFrame = avatarFrame(frame);
  return (
    <Avatar className={cn("size-11 rounded-full border border-border", selectedFrame && "overflow-visible", className)}>
      {url ? <AvatarImage src={url} alt={name} className="rounded-full object-cover" /> : null}
      <AvatarFallback className="rounded-full bg-secondary font-display text-secondary-foreground">
        {name.slice(0, 1).toUpperCase()}
      </AvatarFallback>
      {selectedFrame && (
        <img
          src={selectedFrame.image}
          alt=""
          aria-hidden="true"
          decoding="async"
          className="pointer-events-none absolute -inset-[9%] z-10 size-[118%] max-w-none object-contain"
        />
      )}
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
      <UserAvatar name={name} path={author?.avatar_url ?? null} frame={author?.avatar_frame ?? null} />
      <div className="min-w-0 leading-tight">
        {author ? (
          <span className="flex items-center gap-1">
            <Link
              to="/membro/$userId"
              params={{ userId: author.id }}
              className="block truncate text-sm font-bold hover:text-primary hover:underline"
            >
              <MemberName profile={author} />
            </Link>
            <AdminCrown userId={author.id} />
          </span>
        ) : (
          <p className="truncate text-sm font-bold">{name}</p>
        )}
        <p className="text-xs text-muted-foreground">{timeAgo(at)}</p>
      </div>
    </div>
  );
}

export function StoredImage({ path, alt, small = false, className }: { path: string; alt: string; small?: boolean; className?: string }) {
  const url = useSignedUrl(path);
  if (!url) return <div className={cn("animate-pulse rounded-sm bg-muted", small ? "h-40 w-56" : "h-48 w-full")} />;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="block w-fit max-w-full">
      <img loading="lazy" decoding="async"
        src={url}
        alt={alt}
        className={cn(
          "rounded-sm border border-border object-contain",
          small ? "max-h-64 max-w-full" : "max-h-[32rem] w-full",
          className,
        )}
      />
    </a>
  );
}
