import { BarChart3, BookOpen, Gamepad2, PenLine } from "lucide-react";
import { cn } from "@/lib/utils";

export const CONTENT_TYPES = {
  post: { label: "Publicação", icon: PenLine, color: "bg-accent text-accent-foreground" },
  poll: { label: "Enquete", icon: BarChart3, color: "bg-gold/15 text-gold" },
  quiz: { label: "Quiz", icon: Gamepad2, color: "bg-creative/15 text-creative" },
  wiki: { label: "Wiki", icon: BookOpen, color: "bg-survival/15 text-survival" },
} as const;

export function ContentTypeBadge({ kind }: { kind: keyof typeof CONTENT_TYPES }) {
  const { label, icon: Icon, color } = CONTENT_TYPES[kind];
  return <span className={cn("inline-flex w-fit items-center gap-1.5 rounded-sm px-2 py-1 text-xs font-semibold", color)}><Icon className="size-3.5" />{label}</span>;
}