import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Award } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { CHRISTMAS_MEDAL, isChristmasMedalAvailable } from "@/lib/medals";
import { useMe } from "@/lib/me";
import { canAwardMedals } from "@/lib/permissions";
import { friendlyError } from "@/lib/errors";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { UserAvatar } from "@/components/user-avatar";

export function ProfileMedals({ userId, memberName }: { userId: string; memberName: string }) {
  const [open, setOpen] = useState(false);
  const [awardOpen, setAwardOpen] = useState(false);
  const { data: me } = useMe();
  const qc = useQueryClient();
  const admin = !!me && canAwardMedals(me.role);
  const accepting = isChristmasMedalAvailable();
  const medals = useQuery({
    queryKey: ["member-medals", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("member_medals").select("medal_id").eq("user_id", userId);
      if (error) throw error;
      return data;
    },
  });
  const creator = useQuery({
    queryKey: ["medal-creator", CHRISTMAS_MEDAL.creatorId],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, display_name, avatar_url, avatar_frame").eq("id", CHRISTMAS_MEDAL.creatorId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const received = medals.data?.some((medal) => medal.medal_id === CHRISTMAS_MEDAL.id);
  const award = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("award_member_medal", { _user: userId, _medal: CHRISTMAS_MEDAL.id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(`Medalha entregue a ${memberName}.`);
      setAwardOpen(false);
      qc.invalidateQueries({ queryKey: ["member-medals"] });
      qc.invalidateQueries({ queryKey: ["medal-admin-members"] });
      qc.invalidateQueries({ queryKey: ["admin-log"] });
    },
    onError: (error: Error) => toast.error(friendlyError(error)),
  });

  return (
    <section aria-label="Medalhas do perfil" className="mt-4 space-y-3 border-t border-border pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><Award className="size-4 text-primary" /> Medalhas</h2>
        {admin && <Button size="sm" disabled={medals.isPending || medals.isError || !!received || !accepting} onClick={() => setAwardOpen(true)}>
          <Award /> {received ? "Medalha já entregue" : "Dar medalha"}
        </Button>}
      </div>
      <Button variant="ghost" size="sm" className="h-auto whitespace-normal text-left" onClick={() => setOpen(true)}>Como ganhar a medalha de Natal</Button>
      {admin && !accepting && <p className="text-xs text-muted-foreground">As entregas terminaram em {CHRISTMAS_MEDAL.deadlineLabel}. Quem recebeu mantém a medalha.</p>}
      {medals.isError ? <p className="text-sm text-destructive">Não foi possível carregar as medalhas.</p> : received ? (
        <button type="button" aria-label={CHRISTMAS_MEDAL.name} onClick={() => setOpen(true)} className="flex w-36 flex-col items-center gap-2 bg-transparent text-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
          <img src={CHRISTMAS_MEDAL.image} alt="" width={96} height={96} loading="lazy" className="size-24 object-contain" />
          <span className="text-sm font-semibold leading-snug">{CHRISTMAS_MEDAL.name}</span>
        </button>
      ) : <p className="text-xs text-muted-foreground">{medals.isPending ? "Carregando medalhas…" : "Nenhuma medalha recebida ainda."}</p>}
      {admin && <Dialog open={awardOpen} onOpenChange={setAwardOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Entregar medalha</DialogTitle>
            <DialogDescription>Você vai entregar a medalha a {memberName}.</DialogDescription>
          </DialogHeader>
          <img src={CHRISTMAS_MEDAL.image} alt="" width={96} height={96} className="mx-auto size-24 object-contain" />
          <p className="text-center font-semibold">{CHRISTMAS_MEDAL.name}</p>
          <div className="space-y-2 rounded-md border border-border bg-muted p-3">
            <p className="text-sm"><strong>Para ganhar:</strong> {CHRISTMAS_MEDAL.requirement}</p>
            <p className="text-xs text-muted-foreground">Entregas até {CHRISTMAS_MEDAL.deadlineLabel}, às 23:59 (horário de Brasília).</p>
          </div>
          <p className="text-sm text-muted-foreground">Depois de conferir a foto do membro, confirme a entrega abaixo.</p>
          <Button disabled={award.isPending || !!received || !accepting} onClick={() => award.mutate()}>
            {award.isPending ? "Entregando…" : "Confirmar entrega"}
          </Button>
        </DialogContent>
      </Dialog>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{CHRISTMAS_MEDAL.name}</DialogTitle>
            <DialogDescription>{CHRISTMAS_MEDAL.special}</DialogDescription>
          </DialogHeader>
          <img src={CHRISTMAS_MEDAL.image} alt={CHRISTMAS_MEDAL.name} width={192} height={192} className="mx-auto size-48 object-contain" />
          <Link to="/membro/$userId" params={{ userId: CHRISTMAS_MEDAL.creatorId }} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-md p-2 hover:bg-muted">
            <UserAvatar name={creator.data?.display_name ?? CHRISTMAS_MEDAL.creatorName} path={creator.data?.avatar_url ?? null} frame={creator.data?.avatar_frame ?? null} className="size-10 rounded-full" />
            <span className="text-sm">Criador: <span className="font-semibold text-primary">{CHRISTMAS_MEDAL.creatorName}</span></span>
          </Link>
          <div className="space-y-2 rounded-md border border-border bg-muted p-3">
            <h3 className="font-semibold">Para ganhar:</h3>
            <p className="text-sm leading-relaxed">{CHRISTMAS_MEDAL.requirement}</p>
            <p className="text-xs text-muted-foreground">Disponível até {CHRISTMAS_MEDAL.deadlineLabel}, às 23:59 (horário de Brasília).</p>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}