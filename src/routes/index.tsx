import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ClipboardList,
  FlaskConical,
  Gamepad2,
  MessagesSquare,
  ShieldCheck,
  Users,
} from "lucide-react";
import craftingTable from "@/assets/crafting-table.png.asset.json";
import pickaxe from "@/assets/pickaxe.webp.asset.json";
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
    image: craftingTable.url,
    bar: "bg-survival",
    text: "Mineração, farms, bases e aventuras. Tudo conquistado do zero.",
  },
  {
    name: "CMiauP",
    mode: "Creative",
    image: pickaxe.url,
    bar: "bg-creative",
    text: "Blocos infinitos para construir o que você imaginar e sem limites para a arte.",
  },
];

const features = [
  { icon: Gamepad2, title: "Posts e quizzes", text: "Poste suas builds, crie enquetes e dispute o ranking dos quizzes." },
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
    <main className="public-home min-h-screen bg-background">
      {/* Keep dark tokens over the server photograph for readable text. */}
      <section data-theme="escuro" className="relative isolate overflow-hidden text-foreground">
        <img
          src={hero.url}
          alt=""
          width={1365}
          height={768}
          className="absolute inset-0 -z-20 size-full object-cover object-center"
        />
        <div className="home-shade absolute inset-0 -z-10" />

        <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 border-b border-foreground/15 px-5 py-5 sm:px-8 sm:py-6">
          <span className="flex items-center gap-2 font-display text-xl font-bold">
            <img src={logo.url} alt="" width={40} height={40} className="size-10 rounded-full border border-border object-cover" />
            MiauCraft
          </span>
          <Button asChild variant="outline" className="border-foreground/25 bg-background/30 px-5 backdrop-blur-md">
            <Link to="/auth">Entrar <ArrowRight /></Link>
          </Button>
        </header>

        <div className="mx-auto max-w-6xl px-5 pt-20 pb-32 sm:px-8 sm:pt-28 sm:pb-40">
          <h1 className="text-6xl font-extrabold leading-none tracking-normal sm:text-8xl lg:text-9xl">
            Miau<span className="text-gold">Craft</span>
          </h1>
          <p className="mt-6 max-w-lg text-lg font-medium leading-relaxed text-foreground/90 sm:text-xl">
            Servidor de Minecraft criados pelos usuários do Miau
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" variant="gold" className="h-12">
              <Link to="/auth" search={{ modo: "pedir" }}>
                Pedir permissão <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12 border-foreground/25 bg-background/35 backdrop-blur-md">
              <Link to="/auth">Já tenho conta</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12 border-foreground/25 bg-background/35 backdrop-blur-md">
              <Link to="/teste-amigo-secreto">
                <FlaskConical /> Prévia do Amigo Secreto
              </Link>
            </Button>
          </div>
          <p className="mt-5 flex items-center gap-2 text-sm text-foreground/75">
            <ShieldCheck className="size-4 shrink-0 text-gold" /> Só entra quem a administração aceitar.
          </p>
        </div>
      </section>

      <div className="relative mx-auto max-w-6xl space-y-20 px-5 pb-10 sm:px-8 sm:pb-14">
        <section aria-labelledby="servidores" className="-mt-16">
          <h2 id="servidores" className="sr-only">
            Nossos servidores
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {servers.map((s) => (
              <li key={s.name} className="entry-panel relative overflow-hidden rounded-lg border border-border bg-card p-7 sm:p-8">
                <span className={`absolute inset-y-0 left-0 w-1 ${s.bar}`} />
                <div className="flex items-center gap-3">
                  <img src={s.image} alt="" width={56} height={56} className="size-14 shrink-0 object-contain [image-rendering:pixelated]" />
                  <div>
                    <h3 className="text-2xl font-bold leading-tight">{s.name}</h3>
                    <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{s.mode}</p>
                  </div>
                </div>
                <p className="mt-5 max-w-md leading-relaxed text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="recursos">
          <h2 id="recursos" className="text-3xl font-bold sm:text-4xl">
            Tudo o que rola por aqui
          </h2>
          <ul className="mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <li key={f.title} className="border-t border-border py-6">
                <span className="flex size-10 items-center justify-center rounded-md border border-gold/20 bg-gold/10 text-gold">
                  <f.icon className="size-5" />
                </span>
                <h3 className="mt-3 text-lg font-semibold">{f.title}</h3>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">{f.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="como-entrar" className="border-y border-border py-10 sm:py-12">
          <h2 id="como-entrar" className="text-3xl font-bold sm:text-4xl">
            Como entrar
          </h2>
          <ol className="mt-8 grid gap-8 sm:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title}>
                <span className="font-display text-4xl font-semibold text-gold/70">
                  0{i + 1}
                </span>
                <h3 className="mt-3 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ol>
          <Button asChild size="lg" variant="gold" className="mt-8">
            <Link to="/auth" search={{ modo: "pedir" }}>
              Pedir permissão <ArrowRight />
            </Link>
          </Button>
        </section>

        <footer className="grid gap-8 text-sm leading-relaxed text-muted-foreground sm:grid-cols-2">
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
