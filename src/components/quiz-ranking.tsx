import { MemberName } from "@/components/member-name";
import { AdminCrown } from "@/components/role-badge";
import { Link } from "@tanstack/react-router";
import { type Author, UserAvatar } from "@/components/user-avatar";
import type { Ranked } from "@/lib/quiz";
import { cn } from "@/lib/utils";

/** Numbered list of members and their points. */
export function RankingList({
  rows,
  profileOf,
  myId,
  emptyText,
}: {
  rows: Ranked[];
  profileOf: (userId: string) => Author;
  myId: string | undefined;
  emptyText: string;
}) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  return (
    <ol className="space-y-1">
      {rows.map((r, i) => {
        const name = profileOf(r.userId)?.display_name ?? "Jogador";
        return (
          <li key={r.userId} className={cn("flex items-center gap-3 rounded-md px-2 py-1.5", r.userId === myId && "bg-accent")}>
            <span className={cn("w-7 text-center font-display text-lg font-bold", i < 3 ? "text-gold" : "text-muted-foreground")}>{i + 1}º</span>
            <UserAvatar name={name} path={profileOf(r.userId)?.avatar_url ?? null} frame={profileOf(r.userId)?.avatar_frame ?? null} className="size-8 rounded-full" />
            <Link to="/membro/$userId" params={{ userId: r.userId }} className="min-w-0 flex-1 truncate text-sm font-bold hover:underline">
              <MemberName profile={profileOf(r.userId)} /> <AdminCrown userId={r.userId} />
            </Link>
            <span className="text-sm font-bold tabular-nums">
              {r.points} {r.points === 1 ? "ponto" : "pontos"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
