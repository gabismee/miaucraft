import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { isValidUsername, loginAddress, normalizeUsername } from "@/lib/username";

type Search = { modo?: "convite"; convite?: string };

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(s["modo"] === "convite" || typeof s["convite"] === "string" ? { modo: "convite" as const } : {}),
    ...(typeof s["convite"] === "string" ? { convite: s["convite"].slice(0, 40) } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Entrar — SmiauP" },
      { name: "description", content: "Entre no SmiauP com seu nome e senha, ou use o seu convite." },
      { property: "og:title", content: "Entrar — SmiauP" },
      { property: "og:description", content: "Entre no SmiauP com seu nome e senha, ou use o seu convite." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"entrar" | "convite">(search.modo ? "convite" : "entrar");
  const [first, setFirst] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState(search.convite ?? "");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/feed", replace: true });
    });
    supabase.rpc("signup_status", { _code: "" }).then(({ data }) => {
      if (data === "first") {
        setFirst(true);
        setMode("convite");
      }
    });
  }, [navigate]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const username = normalizeUsername(name);
      if (!isValidUsername(username)) {
        throw new Error("O nome precisa ter de 3 a 24 letras ou números, sem espaços.");
      }
      if (mode === "entrar") {
        const { error } = await supabase.auth.signInWithPassword({ email: loginAddress(username), password });
        if (error) throw new Error("Nome ou senha incorretos.");
      } else {
        if (password.length < 8) throw new Error("A senha precisa ter pelo menos 8 caracteres.");
        const { data: status } = await supabase.rpc("signup_check", { _code: code, _username: username });
        if (status === "invalid") throw new Error("Código de convite inválido ou já utilizado.");
        if (status === "wrong_name") {
          throw new Error("Este convite foi feito para outro nome. Use o nome que a ADM combinou com você.");
        }
        const { data, error } = await supabase.auth.signUp({
          email: loginAddress(username),
          password,
          options: { data: { display_name: name.trim(), invite_code: code.trim() } },
        });
        if (error) {
          throw new Error(
            /registered|exists/i.test(error.message)
              ? "Esse nome já está em uso. Escolha outro."
              : "Não foi possível usar o convite. Confira os dados.",
          );
        }
        if (!data.session) {
          const { error: signInError } = await supabase.auth.signInWithPassword({
            email: loginAddress(username),
            password,
          });
          if (signInError) throw new Error("Esse nome já está em uso. Escolha outro.");
        }
      }
      navigate({ to: "/feed", replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Algo deu errado.");
    } finally {
      setBusy(false);
    }
  }

  const invite = mode === "convite";
  return (
    <main className="bg-blocks flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-sm border border-border bg-card p-6 shadow-block">
        <Link to="/" className="font-display text-3xl font-bold text-primary">
          SmiauP
        </Link>
        <h1 className="mt-4 text-xl font-semibold">
          {first ? "Primeira entrada" : invite ? "Usar meu convite" : "Entrar"}
        </h1>
        <form onSubmit={submit} className="mt-4 space-y-3">
          {invite && !first && (
            <div className="space-y-1">
              <Label htmlFor="code">Código do convite</Label>
              <Input id="code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={40} required />
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor="name">{invite ? "Escolha um nome" : "Nome"}</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={24}
              autoComplete="username"
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="password">{invite ? "Escolha uma senha" : "Senha"}</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={invite ? "new-password" : "current-password"}
              required
            />
          </div>
          {invite && (
            <p className="rounded-sm bg-muted p-2 text-xs text-muted-foreground">
              {first
                ? "Você é a primeira pessoa do site e já entra como ADM, sem convite."
                : "Use exatamente o nome que a ADM combinou com você: o convite só vale para ele. Guarde o nome e a senha para entrar depois."}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Aguarde…" : "Entrar"}
          </Button>
        </form>
        {!first && (
          <button
            className="mt-4 text-left text-sm text-secondary-foreground hover:underline"
            onClick={() => setMode(invite ? "entrar" : "convite")}
          >
            {invite ? "Já usei meu convite — entrar" : "Tenho um convite"}
          </button>
        )}
      </div>
    </main>
  );
}
