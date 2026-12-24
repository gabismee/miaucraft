import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Award } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { CHRISTMAS_MEDAL } from "@/lib/medals";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { UserAvatar } from "@/components/user-avatar";

export function ProfileMedals({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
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

  return (
    <section aria-label="Medalhas do perfil" className="mt-4 space-y-3 border-t border-border pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><Award className="size-4 text-primary" /> Medalhas</h2>
        <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>Como ganhar a medalha de Natal</Button>
      </div>
      {medals.isError ? <p className="text-sm text-destructive">Não foi possível carregar as medalhas.</p> : received ? (
        <button type="button" aria-label={CHRISTMAS_MEDAL.name} onClick={() => setOpen(true)} className="flex items-center gap-3 rounded-md border border-border bg-background p-2 text-left hover:bg-muted">
          <img src={CHRISTMAS_MEDAL.image} alt="" width={72} height={72} loading="lazy" className="size-18 object-contain" />
          <span className="text-sm font-semibold">{CHRISTMAS_MEDAL.name}</span>
        </button>
      ) : <p className="text-xs text-muted-foreground">{medals.isPending ? "Carregando medalhas…" : "Nenhuma medalha recebida ainda."}</p>}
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