import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BookOpen,
  CalendarDays,
  ClipboardList,
  Gamepad2,
  MessagesSquare,
  Paintbrush,
  Pickaxe,
  ShieldCheck,
  Users,
} from "lucide-react";
import hero from "@/assets/servidor.png.asset.json";
import logo from "@/assets/smiaup-logo.png.asset.json";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MiauCraft — Servidores de Minecraft do Miau" },
      {
        name: "description",
        content:
          "Servidor de Minecraft criados pelos usuários do Miau. Conheça o SMiauP (survival) e o CMiauP (creative).",
      },
      { property: "og:title", content: "MiauCraft — Servidores de Minecraft do Miau" },
      {
        property: "og:description",
        content: "Servidor de Minecraft criados pelos usuários do Miau. Conheça o SMiauP (survival) e o CMiauP (creative).",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const servers = [
  {
    name: "SMiauP",
    mode: "Survival",
    icon: Pickaxe,
    bar: "bg-survival",
    text: "Mineração, farms, bases e aventuras. Tudo conquistado do zero.",
  },
  {
    name: "CMiauP",
    mode: "Creative",
    icon: Paintbrush,
    bar: "bg-creative",
    text: "Blocos infinitos para construir o que você imaginar e sem limites para a arte.",
  },
];

const features = [
  { icon: Gamepad2, title: "Publicações e quizzes", text: "Poste suas builds, crie enquetes e dispute o ranking dos quizzes." },
  { icon: Users, title: "Comunidades com chat", text: "Um chat para cada assunto: mineração, construção, redstone…" },
  { icon: MessagesSquare, title: "Fórum", text: "Sugestões e dúvidas, com votos e respostas da galera." },
  { icon: CalendarDays, title: "Eventos", text: "Veja o que vai rolar nos servidores e marque presença." },
  { icon: ClipboardList, title: "Mural", text: "Trocas, doações, serviços e gente procurando grupo." },
  { icon: BookOpen, title: "Wiki", text: "Guias e páginas escritas pelos próprios membros." },
];

const steps = [
  { title: "Peça permissão", text: "Informe seu nick no Miau e no Minecraft e crie uma senha." },
  { title: "A administração aceita", text: "Seu pedido chega para as ADMs, que liberam a sua entrada." },
  { title: "Entre e participe", text: "Com a conta aprovada, o site inteiro fica aberto para você." },
];

function Index() {
  return (
    <main className="min-h-screen bg-background">
      {/* Keep dark tokens over the server photograph for readable text. */}
      <section data-theme="escuro" className="relative isolate overflow-hidden text-foreground">
        <img
          src={hero.url}
          alt=""
          width={1365}
          height={768}
          className="absolute inset-0 -z-20 size-full object-cover object-center"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-background/70 via-background/45 to-background" />

        <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4">
          <span className="flex items-center gap-2 font-display text-xl font-bold">
            <img src={logo.url} alt="" width={40} height={40} className="size-10 rounded-full border border-border object-cover" />
            MiauCraft
          </span>
          <Button asChild size="sm" variant="outline">
            <Link to="/auth">Entrar</Link>
          </Button>
        </header>

        <div className="mx-auto max-w-5xl px-4 pt-14 pb-28 sm:pt-24 sm:pb-40">
          <h1 className="mt-5 text-6xl font-extrabold leading-none sm:text-8xl">
            Miau<span className="text-primary">Craft</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg font-medium sm:text-xl">
            Servidor de Minecraft criados pelos usuários do Miau
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" variant="gold">
              <Link to="/auth" search={{ modo: "pedir" }}>
                Pedir permissão
              </Link>
            </Button>
            <Button asChild size="lg">
              <Link to="/auth">Já tenho conta</Link>
            </Button>
          </div>
          <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
            <ShieldCheck className="size-4" /> Só entra quem a administração aceitar.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-5xl space-y-16 px-4 pb-16">
        <section aria-labelledby="servidores" className="-mt-16 sm:-mt-24">
          <h2 id="servidores" className="sr-only">
            Nossos servidores
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {servers.map((s) => (
              <li key={s.name} className="relative overflow-hidden rounded-lg border border-border bg-card p-6 shadow-block">
                <span className={`absolute inset-x-0 top-0 h-1.5 ${s.bar}`} />
                <div className="flex items-center gap-3">
                  <span className={`flex size-12 items-center justify-center rounded-md text-server-foreground ${s.bar}`}>
                    <s.icon className="size-6" />
                  </span>
                  <div>
                    <h3 className="text-2xl font-bold leading-tight">{s.name}</h3>
                    <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{s.mode}</p>
                  </div>
                </div>
                <p className="mt-4 text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="recursos">
          <h2 id="recursos" className="text-3xl font-bold sm:text-4xl">
            Tudo o que rola por aqui
          </h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <li key={f.title} className="rounded-lg border border-border bg-card p-5 shadow-block">
                <span className="icon-blob">
                  <f.icon className="size-5" />
                </span>
                <h3 className="mt-3 text-lg font-semibold">{f.title}</h3>
                <p className="text-sm text-muted-foreground">{f.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="como-entrar" className="rounded-lg border border-border bg-card p-6 shadow-block sm:p-8">
          <h2 id="como-entrar" className="text-3xl font-bold sm:text-4xl">
            Como entrar
          </h2>
          <ol className="mt-6 grid gap-6 sm:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title}>
                <span className="flex size-10 items-center justify-center rounded-full bg-primary font-display text-lg font-bold text-primary-foreground">
                  {i + 1}
                </span>
                <h3 className="mt-3 text-lg font-semibold">{s.title}</h3>
                <p className="text-sm text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ol>
          <Button asChild size="lg" variant="gold" className="mt-8">
            <Link to="/auth" search={{ modo: "pedir" }}>
              Pedir permissão
            </Link>
          </Button>
        </section>

        <footer className="grid gap-6 border-t border-border pt-6 text-sm text-muted-foreground sm:grid-cols-2">
          <div className="space-y-3">
            <span className="flex items-center gap-2 font-bold text-foreground">
            <img src={logo.url} alt="Ícone do MiauCraft: gatinha preta com capacete de mineração" width={32} height={32} className="size-8 rounded-full object-cover" />
            MiauCraft
            </span>
            <p>SMiauP (survival) · CMiauP (creative)</p>
          </div>
          <div className="space-y-4 sm:justify-self-end">
            <p>Site feito por: <span className="font-semibold text-foreground">Gabisme</span></p>
            <div>
              <p>Projeto Minecraft desenvolvido por:</p>
              <ul className="mt-2 space-y-1 font-semibold text-foreground">
                <li>Gabisme</li>
                <li>CreftBrine</li>
                <li>Alex Minyard</li>
              </ul>
            </div>
          </div>
        </footer>
      </div>
    </main>
  );
}
