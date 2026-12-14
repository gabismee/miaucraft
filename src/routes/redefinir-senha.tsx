import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { ArrowLeft, KeyRound, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { recoveryRequest } from "@/lib/password-recovery";
import { resetRecoveredPassword } from "@/lib/password-recovery.functions";
import { friendlyError } from "@/lib/errors";
import scenery from "@/assets/servidor.png.asset.json";

export const Route = createFileRoute("/redefinir-senha")({
  head: () => ({ meta: [
    { title: "Recuperar senha — MiauCraft" },
    { name: "description", content: "Recupere sua conta do MiauCraft sem e-mail, com confirmação de um ADM e um código de uso único." },
    { property: "og:title", content: "Recuperar senha — MiauCraft" },
    { property: "og:description", content: "Peça a recuperação e escolha uma nova senha depois da confirmação de um ADM." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: PasswordRecovery,
});

function PasswordRecovery() {
  const reset = useServerFn(resetRecoveredPassword);
  const [mode, setMode] = useState<"request" | "reset">("request");
  const [nick, setNick] = useState("");
  const [details, setDetails] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [done, setDone] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "request") {
        const data = recoveryRequest({ nick, details });
        const { error } = await supabase.rpc("request_password_recovery", { _login: data.nick, _details: data.details });
        if (error) throw new Error("Não foi possível enviar o pedido. Tente novamente.");
        setSent(true);
      } else {
        if (password !== confirm) throw new Error("As duas senhas não são iguais.");
        await reset({ data: { nick, code, password } });
        toast.dismiss();
        setPassword(""); setConfirm(""); setCode(""); setDone(true);
      }
    } catch (e) { toast.error(friendlyError(e)); }
    finally { setBusy(false); }
  }
  return <main className="public-entry relative isolate flex min-h-svh flex-col bg-background px-5 py-6 sm:px-10">
    <img src={scenery.url} alt="" className="absolute inset-0 -z-20 size-full object-cover" /><div className="entry-shade absolute inset-0 -z-10" />
    <header className="mx-auto w-full max-w-6xl"><Button asChild variant="outline"><Link to="/auth"><ArrowLeft /> Voltar para entrar</Link></Button></header>
    <div className="flex flex-1 items-center justify-center py-10"><section className="entry-panel w-full max-w-[440px] space-y-5 rounded-lg border border-border bg-card/95 p-6 text-card-foreground backdrop-blur-xl sm:p-9">
      <KeyRound className="size-8 text-gold" /><h1 className="text-3xl font-semibold">Recuperar senha</h1>
      {done ? <><p role="status">Senha redefinida! Entre com sua nova senha.</p><Button asChild className="w-full"><Link to="/auth">Entrar</Link></Button></> : <>
        <div className="grid grid-cols-2 gap-2"><Button variant={mode === "request" ? "secondary" : "outline"} disabled={busy} onClick={() => setMode("request")}>Pedir recuperação</Button><Button variant={mode === "reset" ? "secondary" : "outline"} disabled={busy} onClick={() => setMode("reset")}>Tenho um código</Button></div>
        {sent && mode === "request" ? <div className="space-y-4"><p role="status">Se o nick corresponde a uma conta aprovada, o pedido ficará disponível para os ADMs. Fale com um ADM por um contato que ele já conhece para confirmar sua identidade e receber o código.</p><p className="text-sm text-muted-foreground">Só é aceito um pedido por conta a cada hora. Ninguém pode ver ou recuperar sua senha antiga.</p><Button className="w-full" onClick={() => setMode("reset")}>Já recebi o código</Button></div> : <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2"><Label htmlFor="recovery-nick">Nick usado para entrar</Label><Input id="recovery-nick" value={nick} onChange={(e) => setNick(e.target.value)} maxLength={24} autoComplete="username" required /></div>
          {mode === "request" ? <><p className="text-sm text-muted-foreground">Um ADM precisa confirmar que a conta é sua antes de liberar a troca. Não envie senhas.</p><div className="space-y-2"><Label htmlFor="recovery-details">Informação para confirmar sua identidade</Label><Textarea id="recovery-details" value={details} onChange={(e) => setDetails(e.target.value)} minLength={10} maxLength={500} placeholder="Seu nick no Minecraft e como um ADM pode reconhecer você." required /><p className="text-right text-xs text-muted-foreground">{details.length}/500</p></div></> : <><p className="text-sm text-muted-foreground">Use o código enviado em particular por um ADM. Ele vale por 1 hora e só pode ser usado uma vez.</p><div className="space-y-2"><Label htmlFor="recovery-code">Código de recuperação</Label><Input id="recovery-code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={32} autoComplete="off" required /></div><div className="space-y-2"><Label htmlFor="recovery-password">Nova senha</Label><Input id="recovery-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} maxLength={128} autoComplete="new-password" required /></div><div className="space-y-2"><Label htmlFor="recovery-confirm">Repita a nova senha</Label><Input id="recovery-confirm" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} minLength={8} maxLength={128} autoComplete="new-password" required /></div></>}
          <Button type="submit" variant="gold" className="w-full" disabled={busy}><Send />{busy ? "Aguarde…" : mode === "request" ? "Enviar pedido" : "Redefinir senha"}</Button>
        </form>}
      </>}
    </section></div>
  </main>;
}