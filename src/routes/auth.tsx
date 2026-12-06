import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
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
      toast.error(err instanceof Error ? err.message : "Algo deu errado.");
    } finally {
      setBusy(false);
    }
  }

  const asking = mode === "pedir";
  return (
    <main className="bg-blocks flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-sm border border-border bg-card p-6 shadow-block">
        <Link to="/" className="flex items-center gap-3 font-display text-3xl font-bold text-primary">
          <img src={logo.url} alt="" width={56} height={56} className="size-12 rounded-md border border-border object-cover" />
          MiauCraft
        </Link>
        <h1 className="mt-4 text-xl font-semibold">
          {first ? "Primeira entrada" : asking ? "Pedir permissão" : "Entrar"}
        </h1>
        <form onSubmit={submit} className="mt-4 space-y-3">
          <div className="space-y-1">
            <Label htmlFor="nick">Nick no Miau</Label>
            <Input
              id="nick"
              value={nick}
              onChange={(e) => setNick(e.target.value)}
              maxLength={24}
              autoComplete="username"
              required
            />
          </div>
          {asking && (
            <div className="space-y-1">
              <Label htmlFor="minecraft">Nick no Minecraft</Label>
              <Input
                id="minecraft"
                value={minecraft}
                onChange={(e) => setMinecraft(e.target.value)}
                maxLength={32}
                required
              />
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor="password">{asking ? "Crie uma senha" : "Senha"}</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={asking ? "new-password" : "current-password"}
              required
            />
          </div>
          {asking && (
            <p className="rounded-sm bg-muted p-2 text-xs text-muted-foreground">
              {first
                ? "Você é a primeira pessoa do site e já entra como ADM."
                : "A senha garante que só você use o seu nick. O site libera quando uma ADM aceitar o seu pedido."}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Aguarde…" : asking && !first ? "Pedir permissão" : "Entrar"}
          </Button>
        </form>
        {!first && (
          <button
            className="mt-4 text-left text-sm text-secondary-foreground hover:underline"
            onClick={() => setMode(asking ? "entrar" : "pedir")}
          >
            {asking ? "Já tenho permissão — entrar" : "Ainda não participo — pedir permissão"}
          </button>
        )}
      </div>
    </main>
  );
}
