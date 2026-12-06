import { createFileRoute, Link } from "@tanstack/react-router";
import { Hammer, MessagesSquare, Pickaxe, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SmiauP — Comunidade de Minecraft por convite" },
      {
        name: "description",
        content:
          "SmiauP é uma comunidade fechada de Minecraft com publicações, fórum, suporte e chats por assunto como mineração e construção.",
      },
      { property: "og:title", content: "SmiauP — Comunidade de Minecraft por convite" },
      {
        property: "og:description",
        content: "Publicações, fórum e chats por assunto. Entrada só com convite e aprovação.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const features = [
  { icon: Pickaxe, title: "Mineração", text: "Um chat só para falar de minérios, cavernas e farms." },
  { icon: Hammer, title: "Construção", text: "Mostre suas builds e troque ideias de decoração." },
  { icon: MessagesSquare, title: "Fórum", text: "Sugestões e dúvidas, com respostas da galera." },
  { icon: ShieldCheck, title: "Só convidados", text: "Entrada por convite e aprovação da administração." },
];

function Index() {
  return (
    <main className="bg-blocks flex min-h-screen flex-col items-center justify-center px-4 py-16">
      <div className="w-full max-w-3xl text-center">
        <p className="font-display text-sm uppercase tracking-widest text-accent">Comunidade de Minecraft</p>
        <h1 className="mt-3 text-6xl font-bold text-primary drop-shadow-[4px_4px_0_var(--shadow-color)] sm:text-8xl">
          SmiauP
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground">
          Publicações, fórum e chats por assunto — um cantinho fechado só para quem foi convidado.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg">
            <Link to="/auth">Entrar</Link>
          </Button>
          <Button asChild size="lg" variant="gold">
            <Link to="/auth" search={{ modo: "cadastro" }}>
              Tenho um convite
            </Link>
          </Button>
        </div>
        <ul className="mt-14 grid gap-4 text-left sm:grid-cols-2">
          {features.map((f) => (
            <li key={f.title} className="flex gap-3 rounded-sm border border-border bg-card p-4 shadow-block">
              <f.icon className="mt-0.5 size-6 shrink-0 text-gold" />
              <div>
                <h2 className="text-lg font-semibold">{f.title}</h2>
                <p className="text-sm text-muted-foreground">{f.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
