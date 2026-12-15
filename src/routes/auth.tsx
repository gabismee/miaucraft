import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { friendlyError } from "@/lib/errors";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, ShieldCheck } from "lucide-react";
import scenery from "@/assets/servidor.png.asset.json";
import logo from "@/assets/smiaup-logo.png.asset.json";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { isValidUsername, loginAddress, normalizeUsername } from "@/lib/username";

type Search = { modo?: "pedir" };

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): Search => (s["modo"] === "pedir" ? { modo: "pedir" } : {}),
  head: () => ({
    meta: [
      { title: "Entrar — MiauCraft" },
      { name: "description", content: "Entre no MiauCraft ou peça permissão para participar da comunidade." },
      { property: "og:title", content: "Entrar — MiauCraft" },
      { property: "og:description", content: "Entre no MiauCraft ou peça permissão para participar da comunidade." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"entrar" | "pedir">(search.modo ?? "entrar");
  const [first, setFirst] = useState(false);
  const [busy, setBusy] = useState(false);
  const [nick, setNick] = useState("");
  const [minecraft, setMinecraft] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/feed", replace: true });
    });
    supabase.rpc("signup_status", { _code: "" }).then(({ data }) => {
      if (data === "first") {
        setFirst(true);
        setMode("pedir");
      }
    });
  }, [navigate]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const username = normalizeUsername(nick);
      if (!isValidUsername(username)) {
        throw new Error("O nick precisa ter de 3 a 24 letras ou números, sem espaços.");
      }
      if (mode === "entrar") {
        const { error } = await supabase.auth.signInWithPassword({ email: loginAddress(username), password });
        if (error) throw new Error("Nick ou senha incorretos.");
      } else {
        if (minecraft.trim().length < 3) throw new Error("Informe o seu nick no Minecraft.");
        if (password.length < 8) throw new Error("A senha precisa ter pelo menos 8 caracteres.");
        const { data, error } = await supabase.auth.signUp({
          email: loginAddress(username),
          password,
          options: { data: { display_name: nick.trim(), minecraft_nick: minecraft.trim() } },
        });
        if (error) {
          throw new Error(
            /registered|exists/i.test(error.message)
              ? "Esse nick já está em uso. Escolha outro."
              : /weak|guess|password/i.test(error.message)
                ? "Essa senha é fácil demais de adivinhar. Escolha outra, misturando letras e números."
                : "Não foi possível enviar o pedido. Tente de novo.",
          );
        }
        if (!data.session) {
          const { error: signInError } = await supabase.auth.signInWithPassword({
            email: loginAddress(username),
            password,
          });
          if (signInError) throw new Error("Esse nick já está em uso. Escolha outro.");
        }
      }
      navigate({ to: "/feed", replace: true });
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  const asking = mode === "pedir";
  return (
    <main className="public-entry relative isolate flex min-h-svh flex-col bg-background px-5 py-6 sm:px-10 sm:py-8">
      <img src={scenery.url} alt="" className="absolute inset-0 -z-20 size-full object-cover object-center" />
      <div className="entry-shade absolute inset-0 -z-10" />
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-3 font-display text-2xl font-bold text-foreground">
          <img src={logo.url} alt="" width={48} height={48} className="size-11 rounded-full border border-border object-cover" />
          MiauCraft
        </Link>
        <Button asChild variant="outline" size="icon" className="border-foreground/20 bg-background/40 backdrop-blur-md">
          <Link to="/" aria-label="Voltar ao início" title="Voltar ao início"><ArrowLeft /></Link>
        </Button>
      </header>
      <div className="flex flex-1 items-center justify-center py-12 sm:py-16">
      <section className="entry-panel w-full max-w-[440px] rounded-lg border border-border bg-card/95 p-6 text-card-foreground backdrop-blur-xl sm:p-9">
        <div className="mb-7 flex items-center gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-md border border-gold/30 bg-gold/10 text-gold">
            {asking ? <ShieldCheck className="size-6" /> : <LockKeyhole className="size-6" />}
          </span>
        <h1 className="text-3xl font-semibold leading-tight">
          {first ? "Primeira entrada" : asking ? "Pedir permissão" : "Entrar"}
        </h1>
        </div>
        <form onSubmit={submit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="nick">Nick no Miau</Label>
            <Input
              id="nick"
              className="h-12 border-border bg-background/70 px-4 focus-visible:ring-2"
              value={nick}
              onChange={(e) => setNick(e.target.value)}
              maxLength={24}
              autoComplete="username"
              required
            />
          </div>
          {asking && (
            <div className="space-y-2">
              <Label htmlFor="minecraft">Nick no Minecraft</Label>
              <Input
                id="minecraft"
                className="h-12 border-border bg-background/70 px-4 focus-visible:ring-2"
                value={minecraft}
                onChange={(e) => setMinecraft(e.target.value)}
                maxLength={32}
                required
              />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="password">{asking ? "Crie uma senha" : "Senha"}</Label>
            <div className="relative">
              <Input
                id="password"
                className="h-12 border-border bg-background/70 pl-4 pr-12 focus-visible:ring-2"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={asking ? "new-password" : "current-password"}
                required
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label={showPassword ? "Esconder senha" : "Mostrar senha"}
                title={showPassword ? "Esconder senha" : "Mostrar senha"}
                aria-pressed={showPassword}
                aria-controls="password"
                onClick={() => setShowPassword((visible) => !visible)}
              >
                {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </Button>
            </div>
          </div>
          {asking && (
            <p className="border-l-2 border-gold/60 pl-3 text-sm leading-relaxed text-muted-foreground">
              {first
                ? "Você é a primeira pessoa do site e já entra como ADM."
                : "A senha garante que só você use o seu nick. O site libera quando um ADM aceitar o seu pedido."}
            </p>
          )}
          <Button type="submit" variant="gold" className="h-12 w-full justify-between px-5" disabled={busy}>
            {busy ? "Aguarde…" : asking && !first ? "Pedir permissão" : "Entrar"}
            <ArrowRight aria-hidden="true" />
          </Button>
        </form>
        {!asking && <Button asChild variant="link" className="mt-3 w-full"><Link to="/redefinir-senha">Esqueci minha senha</Link></Button>}
        {!first && (
          <Button
            variant="link"
            className="mt-6 h-auto w-full whitespace-normal border-t border-border px-0 pt-5 text-center text-sm text-muted-foreground"
            onClick={() => setMode(asking ? "entrar" : "pedir")}
          >
            {asking ? "Já tenho permissão — entrar" : "Ainda não participo — pedir permissão"}
          </Button>
        )}
      </section>
      </div>
    </main>
  );
}
