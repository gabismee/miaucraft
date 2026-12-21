import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AnnouncementsPanel } from "@/components/announcements-panel";
import { EventsPanel } from "@/components/events-panel";
import { SecretSanta } from "@/components/secret-santa";
import { ServerFilterBar } from "@/components/server-tag";
import type { ServerFilter } from "@/lib/servers";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_app/avisos")({
  head: () => ({ meta: [
    { title: "Avisos — MiauCraft" },
    { name: "description", content: "Avisos, eventos e atualizações dos servidores do MiauCraft." },
    { property: "og:title", content: "Avisos — MiauCraft" },
    { property: "og:description", content: "Avisos, eventos e atualizações dos servidores do MiauCraft." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: News,
});

const VIEWS = [
  ["tudo", "Tudo"],
  ["avisos", "Avisos"],
  ["eventos", "Eventos"],
] as const;

function News() {
  const [view, setView] = useState<(typeof VIEWS)[number][0]>("tudo");
  const [filter, setFilter] = useState<ServerFilter>("todos");

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="title-marker text-3xl font-bold">Avisos</h1>
        <p className="mt-1 text-sm text-muted-foreground">Avisos, eventos e atualizações do servidor</p>
      </div>
      <div role="group" aria-label="O que mostrar" className="flex flex-wrap gap-2">
        {VIEWS.map(([value, label]) => (
          <button
            key={value}
            aria-pressed={view === value}
            onClick={() => setView(value)}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-bold",
              view === value ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-accent",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <ServerFilterBar value={filter} onChange={setFilter} />
      {view !== "avisos" && <SecretSanta />}
      {view !== "avisos" && <EventsPanel filter={filter} showPast={view === "eventos"} />}
      {view !== "eventos" && <AnnouncementsPanel filter={filter} />}
    </div>
  );
}
