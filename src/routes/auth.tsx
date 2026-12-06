import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

type Search = { modo?: "cadastro"; convite?: string };

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(s["modo"] === "cadastro" || typeof s["convite"] === "string" ? { modo: "cadastro" as const } : {}),
    ...(typeof s["convite"] === "string" ? { convite: s["convite"].slice(0, 40) } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Entrar — SmiauP" },
      { name: "description", content: "Entre no SmiauP ou crie sua conta com um código de convite." },
      { property: "og:title", content: "Entrar — SmiauP" },
      { property: "og:description", content: "Entre no SmiauP ou crie sua conta com um código de convite." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"entrar" | "cadastro" | "esqueci">(search.modo ? "cadastro" : "entrar");
  const [first, setFirst] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState(search.convite ?? "");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/feed", replace: true });
    });
    supabase.rpc("signup_status", { _code: "" }).then(({ data }) => setFirst(data === "first"));
  }, [navigate]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "entrar") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw new Error("E-mail ou senha incorretos (ou e-mail ainda não confirmado).");
        navigate({ to: "/feed", replace: true });
      } else if (mode === "esqueci") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setSent("Enviamos um link para redefinir sua senha. Confira seu e-mail.");
      } else {
        if (name.trim().length < 2) throw new Error("Escolha um nome com pelo menos 2 letras.");
        if (password.length < 8) throw new Error("A senha precisa ter pelo menos 8 caracteres.");
        const { data: status } = await supabase.rpc("signup_status", { _code: code });
        if (status === "invalid") throw new Error("Código de convite inválido ou já utilizado.");
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: name.trim(), invite_code: code.trim() },
          },
        });
        if (error) throw new Error("Não foi possível criar a conta. Confira os dados e o convite.");
        if (data.session) navigate({ to: "/feed", replace: true });
        else setSent("Conta criada! Confirme pelo link que enviamos ao seu e-mail e depois entre.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Algo deu errado.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="bg-blocks flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-sm border border-border bg-card p-6 shadow-block">
        <Link to="/" className="font-display text-3xl font-bold text-primary">
          SmiauP
        </Link>
        <h1 className="mt-4 text-xl font-semibold">
          {mode === "entrar" ? "Entrar" : mode === "cadastro" ? "Criar conta" : "Recuperar senha"}
        </h1>
        {sent ? (
          <p className="mt-4 rounded-sm border border-primary bg-muted p-3 text-sm">{sent}</p>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-3">
            {mode === "cadastro" && (
              <div className="space-y-1">
                <Label htmlFor="name">Nome</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required />
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            {mode !== "esqueci" && (
              <div className="space-y-1">
                <Label htmlFor="password">Senha</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            )}
            {mode === "cadastro" &&
              (first ? (
                <p className="rounded-sm bg-muted p-2 text-xs text-muted-foreground">
                  Esta será a primeira conta do site e já entra como ADM, sem convite.
                </p>
              ) : (
                <div className="space-y-1">
                  <Label htmlFor="code">Código de convite</Label>
                  <Input id="code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={40} required />
                  <p className="text-xs text-muted-foreground">
                    Depois do cadastro, um ADM ainda precisa aprovar sua entrada.
                  </p>
                </div>
              ))}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Aguarde…" : mode === "entrar" ? "Entrar" : mode === "cadastro" ? "Criar conta" : "Enviar link"}
            </Button>
          </form>
        )}
        <div className="mt-4 flex flex-col gap-1 text-sm">
          {mode !== "entrar" && (
            <button className="text-left text-accent hover:underline" onClick={() => { setSent(null); setMode("entrar"); }}>
              Já tenho conta — entrar
            </button>
          )}
          {mode !== "cadastro" && (
            <button className="text-left text-accent hover:underline" onClick={() => { setSent(null); setMode("cadastro"); }}>
              Tenho um convite — criar conta
            </button>
          )}
          {mode === "entrar" && (
            <button className="text-left text-muted-foreground hover:underline" onClick={() => setMode("esqueci")}>
              Esqueci minha senha
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
