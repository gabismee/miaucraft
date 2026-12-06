import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, UserRound } from "lucide-react";
import { THEMES, useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_app/configuracoes")({
  head: () => ({ meta: [{ title: "Configurações — SmiauP" }] }),
  component: Settings,
});

function Settings() {
  const { theme, setTheme } = useTheme();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="title-marker text-3xl font-bold">Configurações</h1>

      <section className="space-y-4 rounded-sm border-2 border-border bg-card p-5 shadow-block">
        <div>
          <h2 className="text-xl font-semibold">Tema do site</h2>
          <p className="text-sm text-muted-foreground">A escolha vale para este aparelho.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {THEMES.map((t) => {
            const active = theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={active}
                onClick={() => setTheme(t.id)}
                className={cn(
                  "overflow-hidden rounded-sm border-2 text-left transition-transform active:scale-95",
                  active ? "border-primary ring-2 ring-ring" : "border-border hover:border-primary",
                )}
              >
                {/* Small preview painted with the theme's own colors */}
                <div data-theme={t.id} className="flex items-center gap-2 bg-background p-3">
                  <span className="size-8 rounded-full bg-primary" />
                  <span className="size-8 rounded-full bg-secondary" />
                  <span className="size-8 rounded-full bg-accent" />
                  <span className="ml-auto h-8 w-16 rounded-full border-2 border-border bg-card" />
                </div>
                <div className="flex items-center justify-between gap-2 p-3">
                  <span>
                    <span className="block font-bold">{t.label}</span>
                    <span className="block text-xs text-muted-foreground">{t.hint}</span>
                  </span>
                  {active && <Check className="size-5 shrink-0 text-primary" />}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3 rounded-sm border-2 border-border bg-card p-5 shadow-block">
        <h2 className="text-xl font-semibold">Conta</h2>
        <Link to="/perfil" className="flex w-fit items-center gap-2 rounded-full border-2 border-input px-4 py-2 text-sm font-bold hover:bg-muted">
          <UserRound className="size-4" /> Editar foto, capa, nome e bio
        </Link>
      </section>
    </div>
  );
}
