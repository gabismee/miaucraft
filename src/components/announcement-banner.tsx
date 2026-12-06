import { useQuery } from "@tanstack/react-query";
import { Megaphone, X } from "lucide-react";
import { useEffect, useState } from "react";
import { ServerBadge } from "@/components/server-tag";
import { supabase } from "@/integrations/supabase/client";

const KEY = "smiaup-avisos-fechados";

/** Active staff announcements, highlighted for every member until they close each one. */
export function AnnouncementBanner() {
  const [closed, setClosed] = useState<string[]>([]);
  useEffect(() => {
    try {
      setClosed(JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[]);
    } catch {
      setClosed([]);
    }
  }, []);

  const { data } = useQuery({
    queryKey: ["announcements"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("announcements")
        .select("id, content, server")
        .eq("active", true)
        .order("created_at", { ascending: false })
        .limit(3);
      if (error) throw error;
      return data;
    },
  });

  const shown = data?.filter((a) => !closed.includes(a.id)) ?? [];
  if (shown.length === 0) return null;

  function close(id: string) {
    const next = [...closed, id].slice(-50);
    setClosed(next);
    localStorage.setItem(KEY, JSON.stringify(next));
  }

  return (
    <div className="mb-5 space-y-2">
      {shown.map((a) => (
        <div
          key={a.id}
          role="status"
          className="flex items-start gap-3 rounded-sm border border-gold bg-card p-4 shadow-block"
        >
          <span className="icon-blob">
            <Megaphone className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 font-display text-sm font-semibold uppercase tracking-wide text-gold">
              Aviso da administração <ServerBadge server={a.server} />
            </p>
            <p className="whitespace-pre-wrap break-words">{a.content}</p>
          </div>
          <button aria-label="Fechar aviso" onClick={() => close(a.id)} className="text-muted-foreground hover:text-foreground">
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
