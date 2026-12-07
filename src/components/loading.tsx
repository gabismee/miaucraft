import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/** The one "loading" look of the site. */
export function Loading({ className }: { className?: string }) {
  return (
    <p role="status" className={cn("flex items-center gap-2 py-2 text-sm text-muted-foreground", className)}>
      <Loader2 className="size-4 animate-spin" /> Carregando…
    </p>
  );
}
