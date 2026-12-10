import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type PollOption = {
  id: string;
  label: string;
  position: number;
  votes: { user_id: string; voter?: { display_name: string } | null }[];
};

/** Poll options with result bars; one vote per person (used in publications and in the chat). */
export function PollBars({
  options,
  myId,
  pending,
  onVote,
}: {
  options: PollOption[];
  myId: string | undefined;
  pending: boolean;
  /** `mine` is the option the member had already chosen, if any. */
  onVote: (optionId: string, mine: string | undefined) => void;
}) {
  const sorted = [...options].sort((a, b) => a.position - b.position);
  const total = sorted.reduce((n, o) => n + o.votes.length, 0);
  const mine = myId ? sorted.find((o) => o.votes.some((v) => v.user_id === myId))?.id : undefined;

  return (
    <div className="space-y-2">
      {sorted.map((o) => {
        const pct = total === 0 ? 0 : Math.round((o.votes.length / total) * 100);
        const chosen = mine === o.id;
        return (
          <div key={o.id}>
            <button
              type="button"
              aria-pressed={chosen}
              disabled={pending}
              onClick={() => onVote(o.id, mine)}
              className={cn(
                "relative block w-full overflow-hidden rounded-full border px-4 py-2 text-left text-sm font-bold",
                chosen ? "border-primary" : "border-border hover:border-primary",
              )}
            >
              <span
                aria-hidden
                className={cn("absolute inset-y-0 left-0 transition-all", chosen ? "bg-accent" : "bg-secondary")}
                style={{ width: `${pct}%` }}
              />
              <span className="relative flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-1.5">
                  {chosen && <Check className="size-4 shrink-0 text-primary" />}
                  <span className="break-words">{o.label}</span>
                </span>
                <span className="shrink-0 text-muted-foreground">{pct}%</span>
              </span>
            </button>
            {o.votes.length > 0 && (
              <p className="mt-1 px-4 text-xs text-muted-foreground">
                {o.votes.map((v) => v.voter?.display_name ?? "Jogador").join(", ")}
              </p>
            )}
          </div>
        );
      })}
      <p className="text-xs text-muted-foreground">
        {total} {total === 1 ? "voto" : "votos"}
        {mine ? " · toque de novo na sua opção para retirar o voto" : ""}
      </p>
    </div>
  );
}
