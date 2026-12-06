import { ArrowBigDown, ArrowBigUp } from "lucide-react";
import type { Vote } from "@/lib/forum";
import { cn } from "@/lib/utils";

/** Up and down arrows with the score between them, as in a link-voting forum. */
export function VoteButtons({
  score,
  mine,
  onVote,
  vertical = false,
  disabled = false,
}: {
  score: number;
  mine: Vote;
  onVote: (clicked: 1 | -1) => void;
  vertical?: boolean;
  disabled?: boolean;
}) {
  const arrow = "rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50";
  return (
    <div className={cn("flex shrink-0 items-center gap-0.5", vertical && "flex-col")}>
      <button
        type="button"
        aria-label="Votar para cima"
        aria-pressed={mine === 1}
        disabled={disabled}
        onClick={() => onVote(1)}
        className={cn(arrow, "hover:text-primary", mine === 1 && "text-primary")}
      >
        <ArrowBigUp className={cn("size-5", mine === 1 && "fill-current")} />
      </button>
      <span
        aria-label={`${score} pontos`}
        className={cn(
          "min-w-6 text-center text-xs font-extrabold tabular-nums",
          mine === 1 && "text-primary",
          mine === -1 && "text-destructive",
        )}
      >
        {score}
      </span>
      <button
        type="button"
        aria-label="Votar para baixo"
        aria-pressed={mine === -1}
        disabled={disabled}
        onClick={() => onVote(-1)}
        className={cn(arrow, "hover:text-destructive", mine === -1 && "text-destructive")}
      >
        <ArrowBigDown className={cn("size-5", mine === -1 && "fill-current")} />
      </button>
    </div>
  );
}
