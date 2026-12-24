import { useState } from "react";
import { Crown, FlaskConical, Gift, Lock, RotateCcw, Shuffle, User, Users } from "lucide-react";
import { confirmAction } from "@/components/confirm";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

type DemoStage = "inscricoes" | "pronto" | "revelado";
type DemoRole = "membro" | "adm";

const DEMO_PEOPLE = ["Gabriela", "Participante 2", "Participante 3"] as const;
const DEMO_RESULTS = [
  { giver: "Gabriela", receiver: "Participante 2" },
  { giver: "Participante 2", receiver: "Participante 3" },
  { giver: "Participante 3", receiver: "Gabriela" },
] as const;

const STAGES: { value: DemoStage; label: string }[] = [
  { value: "inscricoes", label: "Inscrições abertas" },
  { value: "pronto", label: "Pronto para sortear" },
  { value: "revelado", label: "Resultado revelado" },
];

function DemoAvatar({ name, large = false }: { name: string; large?: boolean }) {
  return (
    <Avatar className={`${large ? "size-20 text-2xl" : "size-8 text-sm"} rounded-full border border-border`}>
      <AvatarFallback className="rounded-full bg-secondary font-display text-secondary-foreground">
        {name.slice(0, 1).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );
}

/** Interactive draft-only preview. Every value is fixed and local; nothing reaches the real Secret Santa. */
export function SecretSantaDemo() {
  const [stage, setStage] = useState<DemoStage>("pronto");
  const [role, setRole] = useState<DemoRole>("membro");
  const [joined, setJoined] = useState(true);
  const people = joined ? DEMO_PEOPLE : DEMO_PEOPLE.filter((name) => name !== "Gabriela");

  const chooseStage = (next: DemoStage) => {
    setStage(next);
    if (next !== "inscricoes") setJoined(true);
  };

  const reset = () => {
    setStage("pronto");
    setRole("membro");
    setJoined(true);
  };

  const reveal = async () => {
    const ok = await confirmAction(
      "Sortear seu amigo secreto?",
      "Esta é apenas uma demonstração. O resultado é fictício e não altera o sorteio real.",
    );
    if (ok) setStage("revelado");
  };

  return (
    <div className="mt-6 space-y-4">
      <div role="note" className="flex items-start gap-3 rounded-sm border-2 border-dashed border-gold bg-gold/10 p-4">
        <FlaskConical className="mt-0.5 size-5 shrink-0 text-gold" aria-hidden="true" />
        <div>
          <p className="font-bold">Prévia de teste — não altera o sorteio real</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Nomes e resultados são fictícios. Nenhum clique grava dados, muda participantes ou executa o sorteio de verdade.
          </p>
        </div>
      </div>

      <div className="space-y-4 rounded-sm border border-border bg-card p-4">
        <div>
          <p className="text-sm font-bold">Estado da demonstração</p>
          <div role="group" aria-label="Estado da demonstração" className="mt-2 flex flex-wrap gap-2">
            {STAGES.map((item) => (
              <Button
                key={item.value}
                type="button"
                size="sm"
                variant={stage === item.value ? "default" : "outline"}
                aria-pressed={stage === item.value}
                onClick={() => chooseStage(item.value)}
              >
                {item.label}
              </Button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-sm font-bold">Visualizar como</p>
          <div role="group" aria-label="Visualizar como" className="mt-2 flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={role === "membro" ? "default" : "outline"}
              aria-pressed={role === "membro"}
              onClick={() => setRole("membro")}
            >
              <User className="size-4" aria-hidden="true" /> Membro
            </Button>
            <Button
              type="button"
              size="sm"
              variant={role === "adm" ? "default" : "outline"}
              aria-pressed={role === "adm"}
              onClick={() => setRole("adm")}
            >
              <Crown className="size-4" aria-hidden="true" /> ADM
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Membro vê somente o próprio resultado. ADM também vê o resultado completo fictício.
          </p>
        </div>

        <Button type="button" variant="outline" size="sm" onClick={reset}>
          <RotateCcw className="size-4" aria-hidden="true" /> Reiniciar teste
        </Button>
      </div>

      <section aria-labelledby="demo-amigo-secreto-titulo" className="overflow-hidden rounded-sm border border-border bg-card shadow-block">
        <div className="flex items-center gap-3 border-b border-border bg-accent px-4 py-3 text-accent-foreground">
          <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-primary text-primary-foreground">
            <Gift className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="demo-amigo-secreto-titulo" className="text-xl font-semibold leading-tight">
              Amigo Secreto
            </h2>
            <p className="text-sm">
              {stage === "inscricoes" && "Inscrições abertas até 23/12 às 23:59 (horário de Brasília) — simulação"}
              {stage === "pronto" && "Inscrições encerradas · cada participante sorteia o seu"}
              {stage === "revelado" && "Sorteio realizado — resultado fictício"}
            </p>
          </div>
        </div>

        <div className="space-y-4 p-4">
          {stage === "inscricoes" && (
            <div className="space-y-2">
              <Button
                type="button"
                className="w-full sm:w-auto"
                variant={joined ? "outline" : "default"}
                onClick={() => setJoined(!joined)}
              >
                {joined ? "Sair do Amigo Secreto" : "Participar do Amigo Secreto"}
              </Button>
              <p className="text-sm text-muted-foreground">
                {joined
                  ? "Gabriela está na lista fictícia. Este botão só muda a demonstração."
                  : "Gabriela saiu da lista fictícia. Clique para participar novamente."}
              </p>
            </div>
          )}

          {stage === "pronto" && (
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>A lista está travada. Clique em “Sortear meu amigo” para descobrir quem você tirou.</span>
            </p>
          )}

          {stage === "revelado" && (
            <div className="rounded-sm border-2 border-dashed border-primary bg-background p-4 text-center">
              <p className="text-sm font-bold uppercase tracking-wide text-muted-foreground">Você tirou</p>
              <div className="mt-3 flex flex-col items-center gap-2">
                <DemoAvatar name="Participante 2" large />
                <p className="break-all text-2xl font-bold">Participante 2</p>
              </div>
              <p className="mt-4 text-sm">O amigo secreto será na sala de presentes do servidor.</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Resultado fictício da demonstração. Só você e os ADMs veem este resultado. Guarde segredo!
              </p>
            </div>
          )}

          {stage === "pronto" && joined && (
            <div className="space-y-2 rounded-sm border border-border bg-muted p-3">
              <Button type="button" className="w-full sm:w-auto" onClick={reveal}>
                <Shuffle className="size-4" aria-hidden="true" /> Sortear meu amigo
              </Button>
              <p className="text-xs text-muted-foreground">O resultado aparece só para você. Ninguém tira a si mesmo.</p>
            </div>
          )}

          {role === "adm" && stage === "revelado" && (
            <div className="rounded-sm border border-border bg-muted p-3">
              <h3 className="flex items-center gap-2 text-sm font-bold">
                <Shuffle className="size-4" aria-hidden="true" /> Resultado completo
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">Só ADMs veem esta lista. Todos os resultados são fictícios.</p>
              <ul aria-label="Resultado completo fictício do Amigo Secreto" className="mt-2 space-y-1.5">
                {DEMO_RESULTS.map((result) => (
                  <li
                    key={result.giver}
                    className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-sm border border-border bg-background px-2 py-1.5 text-sm"
                  >
                    <span className="truncate font-bold">{result.giver}</span>
                    <span className="text-xs text-muted-foreground">tirou</span>
                    <span className="truncate font-bold">{result.receiver}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <Users className="size-4" aria-hidden="true" /> Participantes ({people.length})
            </h3>
            <ul aria-label="Participantes fictícios do Amigo Secreto" className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {people.map((name) => (
                <li key={name}>
                  <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-sm border border-border bg-background px-2 py-1.5">
                    <DemoAvatar name={name} />
                    <span className="truncate text-sm font-bold">{name}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
