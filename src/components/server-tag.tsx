import { Paintbrush, Pickaxe } from "lucide-react";
import { isServer, type ServerFilter, type ServerId, SERVERS } from "@/lib/servers";
import { cn } from "@/lib/utils";

const pill = (active: boolean) =>
  cn(
    "rounded-full px-3 py-1 text-xs font-bold",
    active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-accent",
  );

/** Small label saying which server something belongs to (nothing when it is for both). */
export function ServerBadge({ server, className }: { server: string; className?: string }) {
  if (!isServer(server) || server === "ambos") return null;
  const Icon = server === "smiaup" ? Pickaxe : Paintbrush;
  return (
    <span
      title={SERVERS[server].hint}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold text-server-foreground",
        server === "smiaup" ? "bg-survival" : "bg-creative",
        className,
      )}
    >
      <Icon className="size-3" /> {SERVERS[server].label}
    </span>
  );
}

/** Choose the server of something being created. */
export function ServerPicker({ value, onChange }: { value: ServerId; onChange: (server: ServerId) => void }) {
  return (
    <div role="group" aria-label="Servidor" className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-bold text-muted-foreground">Servidor:</span>
      {(Object.keys(SERVERS) as ServerId[]).map((id) => (
        <button key={id} type="button" aria-pressed={value === id} className={pill(value === id)} onClick={() => onChange(id)}>
          {SERVERS[id].label}
          {id !== "ambos" && <span className="font-medium opacity-80"> · {SERVERS[id].hint}</span>}
        </button>
      ))}
    </div>
  );
}

/** Show everything, or only what concerns one server. */
export function ServerFilterBar({ value, onChange }: { value: ServerFilter; onChange: (filter: ServerFilter) => void }) {
  const options: [ServerFilter, string][] = [
    ["todos", "Todos os servidores"],
    ["smiaup", "SMiauP"],
    ["cmiaup", "CMiauP"],
  ];
  return (
    <div role="group" aria-label="Filtrar por servidor" className="flex flex-wrap gap-2">
      {options.map(([id, label]) => (
        <button key={id} type="button" aria-pressed={value === id} className={pill(value === id)} onClick={() => onChange(id)}>
          {label}
        </button>
      ))}
    </div>
  );
}
