import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nova senha — SmiauP" },
      { name: "description", content: "Defina uma nova senha para a sua conta do SmiauP." },
      { property: "og:title", content: "Nova senha — SmiauP" },
      { property: "og:description", content: "Defina uma nova senha para a sua conta do SmiauP." },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("A senha precisa ter pelo menos 8 caracteres.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error("Link expirado ou inválido. Peça um novo na tela de entrada.");
      return;
    }
    toast.success("Senha alterada!");
    navigate({ to: "/feed", replace: true });
  }

  return (
    <main className="bg-blocks flex min-h-screen items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-3 rounded-sm border border-border bg-card p-6 shadow-block">
        <h1 className="text-xl font-semibold">Definir nova senha</h1>
        <div className="space-y-1">
          <Label htmlFor="password">Nova senha</Label>
          <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <Button type="submit" className="w-full" disabled={busy}>
          Salvar senha
        </Button>
      </form>
    </main>
  );
}
