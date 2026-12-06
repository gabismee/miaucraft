import { createFileRoute, Link } from "@tanstack/react-router";
import { Hammer, MessagesSquare, PawPrint, Pickaxe, ShieldCheck } from "lucide-react";
import mascote from "@/assets/smiaup-mascote.webp";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SmiauP — Comunidade fechada de Minecraft" },
      {
        name: "description",
        content:
          "SmiauP é uma comunidade fechada de Minecraft com publicações, fórum, suporte e chats por assunto como mineração e construção.",
      },
      { property: "og:title", content: "SmiauP — Comunidade fechada de Minecraft" },
      {
        property: "og:description",
        content: "Publicações, fórum e chats por assunto. Entrada só com aprovação da administração.",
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
  { icon: ShieldCheck, title: "Só com permissão", text: "Você pede para entrar e a administração aceita." },
];

function Index() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-4 py-12">
      <div className="grid items-center gap-8 md:grid-cols-2">
        <div className="text-center md:text-left">
          <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-4 py-1.5 text-sm font-bold text-secondary-foreground">
            <PawPrint className="size-4" /> Comunidade de Minecraft
          </p>
          <h1 className="mt-4 text-6xl font-bold text-primary sm:text-8xl">SmiauP</h1>
          <p className="mt-4 text-lg text-muted-foreground">
            Publicações, fórum e chats por assunto — um cantinho fechado, só para quem a administração aceitar.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3 md:justify-start">
            <Button asChild size="lg">
              <Link to="/auth">Entrar</Link>
            </Button>
            <Button asChild size="lg" variant="gold">
              <Link to="/auth" search={{ modo: "pedir" }}>
                Pedir permissão
              </Link>
            </Button>
          </div>
        </div>
        <img
          src={mascote}
          alt="Mascote do SmiauP: um gatinho minerador sentado em um bloco de grama"
          width={720}
          height={720}
          className="mx-auto w-full max-w-sm rounded-[2.5rem] border-2 border-border shadow-block"
        />
      </div>
      <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {features.map((f) => (
          <li key={f.title} className="rounded-sm border-2 border-border bg-card p-4 shadow-block">
            <span className="icon-blob">
              <f.icon className="size-5" />
            </span>
            <h2 className="mt-3 text-lg font-semibold">{f.title}</h2>
            <p className="text-sm text-muted-foreground">{f.text}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
