import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";

/** Heart with the number of likes; pressed when the signed-in member liked it. */
export function LikeButton({
  liked,
  count,
  disabled,
  label,
  onToggle,
}: {
  liked: boolean;
  count: number;
  disabled?: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={liked}
      aria-label={liked ? `Descurtir ${label}` : `Curtir ${label}`}
      disabled={disabled}
      onClick={onToggle}
      className={cn(
        "flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold transition-transform active:scale-90",
        liked ? "bg-accent text-primary" : "text-muted-foreground hover:bg-muted",
      )}
    >
      <Heart className={cn("size-4", liked && "fill-primary")} /> {count}
    </button>
  );
}
