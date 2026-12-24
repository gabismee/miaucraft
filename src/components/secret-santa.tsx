import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Gift, Lock, Shuffle, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { confirmAction } from "@/components/confirm";
import { Loading } from "@/components/loading";
import { MemberName } from "@/components/member-name";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/errors";
import { useMe } from "@/lib/me";
import { canPostEvents } from "@/lib/permissions";
import { canDrawSecretSanta, secretSantaDeadline, secretSantaPhase } from "@/lib/secret-santa";

const PROFILE = "id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font";

/**
 * Amigo Secreto: members join or leave until the deadline, an ADM draws once, and each
 * person reads only their own result. The database returns the other rows to ADMs only.
 */
export function SecretSanta() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(timer);
  }, []);

  const admin = !!me && canPostEvents(me.role);
  const state = useQuery({
    queryKey: ["secret-santa", me?.id],
    enabled: !!me,
    queryFn: async () => {
      if (!me) throw new Error("Sem sessão");
      const [settings, participants, mine] = await Promise.all([
        supabase.from("secret_santa_settings").select("closes_at, drawn_at").maybeSingle(),
        supabase
          .from("secret_santa_participants")
          .select(`user_id, created_at, profile:profiles!secret_santa_participants_user_id_fkey(${PROFILE})`)
          .order("created_at")
          .order("user_id")
          .limit(1000),
        supabase
          .from("secret_santa_draws")
          .select(`receiver:profiles!secret_santa_draws_receiver_id_fkey(${PROFILE})`)
          .eq("giver_id", me.id)
          .maybeSingle(),
      ]);
      const error = settings.error ?? participants.error ?? mine.error;
      if (error) throw error;
      return { settings: settings.data, participants: participants.data ?? [], receiver: mine.data?.receiver ?? null };
    },
  });
  const allDraws = useQuery({
    queryKey: ["secret-santa", "all-draws"],
    enabled: admin && !!state.data?.settings?.drawn_at,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("secret_santa_draws")
        .select(
          `giver_id, giver:profiles!secret_santa_draws_giver_id_fkey(${PROFILE}), receiver:profiles!secret_santa_draws_receiver_id_fkey(${PROFILE})`,
        )
        .order("giver_id")
        .limit(1000);
      if (error) throw error;
      return [...data].sort((a, b) =>
        (a.giver?.display_name ?? "").localeCompare(b.giver?.display_name ?? "", "pt-BR"),
      );
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["secret-santa"] });
  const onError = (e: Error) => {
    toast.error(friendlyError(e));
    refresh();
  };

  const toggle = useMutation({
    mutationFn: async (join: boolean) => {
      if (!me) return;
      const { error } = join
        ? await supabase.from("secret_santa_participants").insert({ user_id: me.id })
        : await supabase.from("secret_santa_participants").delete().eq("user_id", me.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: (_, join) => {
      toast.success(join ? "Você está no Amigo Secreto!" : "Você saiu do Amigo Secreto.");
      refresh();
    },
    onError,
  });

  const draw = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("secret_santa_draw");
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Sorteio feito! Cada participante já pode ver quem tirou.");
      refresh();
    },
    onError,
  });

  if (state.isLoading || !me) return <Loading />;
  const data = state.data;
  if (!data?.settings) return null;

  const phase = secretSantaPhase(data.settings, now);
  const deadline = secretSantaDeadline(data.settings.closes_at);
  const people = data.participants;
  const joined = !!me && people.some((p) => p.user_id === me.id);

  return (
    <section
      aria-labelledby="amigo-secreto-titulo"
      className="overflow-hidden rounded-sm border border-border bg-card shadow-block"
    >
      <div className="flex items-center gap-3 border-b border-border bg-accent px-4 py-3 text-accent-foreground">
        <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-primary text-primary-foreground">
          <Gift className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 id="amigo-secreto-titulo" className="text-xl font-semibold leading-tight">
            Amigo Secreto
          </h2>
          <p className="text-sm">
            {phase === "inscricoes" && `Inscrições abertas até ${deadline} (horário de Brasília)`}
            {phase === "aguardando" && "Inscrições encerradas · aguardando o sorteio"}
            {phase === "sorteado" && "Sorteio realizado"}
          </p>
        </div>
      </div>

      <div className="space-y-4 p-4">
        {phase === "inscricoes" && (
          <div className="space-y-2">
            <Button
              className="w-full sm:w-auto"
              variant={joined ? "outline" : "default"}
              disabled={toggle.isPending}
              onClick={() => toggle.mutate(!joined)}
            >
              {joined ? "Sair do Amigo Secreto" : "Participar do Amigo Secreto"}
            </Button>
            <p className="text-sm text-muted-foreground">
              {joined
                ? "Você está na lista. Dá para sair até o fim das inscrições."
                : "Um toque e você entra na lista com o seu nick."}
            </p>
          </div>
        )}

        {phase === "aguardando" && (
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              A lista está travada.{" "}
              {joined ? "Você está participando — o resultado aparece aqui depois do sorteio." : "Você não entrou nesta edição."}
            </span>
          </p>
        )}

        {phase === "sorteado" &&
          (data.receiver ? (
            <div className="rounded-sm border-2 border-dashed border-primary bg-background p-4 text-center">
              <p className="text-sm font-bold uppercase tracking-wide text-muted-foreground">Você tirou</p>
              <Link
                to="/membro/$userId"
                params={{ userId: data.receiver.id }}
                className="mt-3 flex flex-col items-center gap-2"
              >
                <UserAvatar
                  name={data.receiver.display_name}
                  path={data.receiver.avatar_url}
                  frame={data.receiver.avatar_frame}
                  className="size-20 text-2xl"
                />
                <MemberName profile={data.receiver} className="break-all text-2xl font-bold" />
              </Link>
              <p className="mt-4 text-sm">O amigo secreto será na sala de presentes do servidor.</p>
              <p className="mt-1 text-xs text-muted-foreground">Só você e os ADMs veem este resultado. Guarde segredo!</p>
            </div>
          ) : (
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>Você não participou desta edição. O amigo secreto será na sala de presentes do servidor.</span>
            </p>
          ))}

        {canDrawSecretSanta(phase, joined) && (
          <div className="space-y-2 rounded-sm border border-border bg-muted p-3">
            <Button
              className="w-full sm:w-auto"
              disabled={draw.isPending || people.length < 2}
              onClick={async () => {
                const ok = await confirmAction(
                  "Sortear o Amigo Secreto?",
                  `O sorteio é feito uma única vez com ${people.length} participantes e não pode ser refeito.`,
                );
                if (ok) draw.mutate();
              }}
            >
              <Shuffle className="size-4" aria-hidden="true" /> Fazer o sorteio
            </Button>
            <p className="text-xs text-muted-foreground">
              {people.length < 2
                ? "É preciso ter pelo menos 2 participantes para sortear."
                : "Qualquer participante pode fazer o sorteio, uma única vez, para todo mundo."}
            </p>
          </div>
        )}

        {admin && phase === "sorteado" && (
          <div className="rounded-sm border border-border bg-muted p-3">
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <Shuffle className="size-4" aria-hidden="true" /> Resultado completo
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">Só ADMs veem esta lista.</p>
            {allDraws.isLoading ? (
              <Loading />
            ) : allDraws.error ? (
              <p className="mt-2 text-sm text-destructive">Não foi possível carregar o resultado.</p>
            ) : (
              <ul aria-label="Resultado completo do Amigo Secreto" className="mt-2 space-y-1.5">
                {(allDraws.data ?? []).map((d) => (
                  <li
                    key={d.giver_id}
                    className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-sm border border-border bg-background px-2 py-1.5 text-sm"
                  >
                    <MemberName profile={d.giver} className="truncate font-bold" />
                    <span className="text-xs text-muted-foreground">tirou</span>
                    <MemberName profile={d.receiver} className="truncate font-bold" />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <Users className="size-4" aria-hidden="true" /> Participantes ({people.length})
          </h3>
          {people.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">Ninguém entrou ainda.</p>
          ) : (
            <ul aria-label="Participantes do Amigo Secreto" className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {people.map((p) => (
                <li key={p.user_id}>
                  <Link
                    to="/membro/$userId"
                    params={{ userId: p.user_id }}
                    className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-sm border border-border bg-background px-2 py-1.5 hover:bg-muted"
                  >
                    <UserAvatar
                      name={p.profile?.display_name ?? "Jogador"}
                      path={p.profile?.avatar_url ?? null}
                      frame={p.profile?.avatar_frame ?? null}
                      className="size-8 text-sm"
                    />
                    <MemberName profile={p.profile} className="truncate text-sm font-bold" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
