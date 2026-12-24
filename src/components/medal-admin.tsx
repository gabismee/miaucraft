import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Award } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { friendlyError } from "@/lib/errors";
import { Loading } from "@/components/loading";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { CHRISTMAS_MEDAL, isChristmasMedalAvailable } from "@/lib/medals";

const onError = (e: Error) => toast.error(friendlyError(e));

/** ADM checks the photo and hands the medal over (or takes it back) from here. */
export function MedalAdmin() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const accepting = isChristmasMedalAvailable();

  const members = useQuery({
    queryKey: ["medal-admin-members"],
    queryFn: async () => {
      const [profiles, medals] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, display_name, avatar_url, avatar_frame, minecraft_nick")
          .eq("status", "approved")
          .order("display_name")
          .limit(1000),
        supabase.from("member_medals").select("user_id, medal_id").eq("medal_id", CHRISTMAS_MEDAL.id).limit(1000),
      ]);
      if (profiles.error) throw profiles.error;
      if (medals.error) throw medals.error;
      const has = new Set(medals.data.map((m) => m.user_id));
      return profiles.data.map((p) => ({ ...p, hasMedal: has.has(p.id) }));
    },
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["medal-admin-members"] });
    qc.invalidateQueries({ queryKey: ["member-medals"] });
  };

  const toggle = useMutation({
    mutationFn: async (v: { id: string; name: string; on: boolean }) => {
      const { error } = await supabase.rpc(v.on ? "remove_member_medal" : "award_member_medal", {
        _user: v.id,
        _medal: CHRISTMAS_MEDAL.id,
      });
      if (error) throw error;
      return v;
    },
    onSuccess: (v) => {
      toast.success(v.on ? `Medalha retirada de ${v.name}.` : `Medalha entregue a ${v.name}.`);
      refresh();
    },
    onError,
  });

  const wanted = search.trim().toLowerCase();
  const sorted = (members.data ?? []).filter(
    (m) => !wanted || m.display_name.toLowerCase().includes(wanted) || (m.minecraft_nick ?? "").toLowerCase().includes(wanted),
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 rounded-sm border border-border bg-card p-3">
        <img src={CHRISTMAS_MEDAL.image} alt="" width={72} height={72} loading="lazy" className="size-16 shrink-0 object-contain" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-semibold">
            <Award className="size-4 text-primary" /> {CHRISTMAS_MEDAL.name}
          </p>
          <p className="text-sm text-muted-foreground">{CHRISTMAS_MEDAL.special}</p>
          <p className="mt-1 text-sm">
            <span className="font-semibold">Para ganhar:</span> {CHRISTMAS_MEDAL.requirement}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {accepting ? `Entregas até ${CHRISTMAS_MEDAL.deadlineLabel}, às 23:59 (horário de Brasília).` : `As entregas terminaram em ${CHRISTMAS_MEDAL.deadlineLabel}.`}
          </p>
        </div>
      </div>

      <input
        type="search"
        className="field w-full"
        placeholder="Procurar por nick…"
        aria-label="Procurar membro por nick"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {members.isLoading && <Loading />}
      {members.isError && <p className="text-sm text-destructive">Não foi possível carregar os membros.</p>}
      {members.data && sorted.length === 0 && (
        <p className="py-8 text-center text-muted-foreground">{wanted ? "Ninguém com esse nick." : "Nenhum membro aprovado."}</p>
      )}

      <ul className="space-y-2">
        {sorted.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-3 rounded-sm border border-border bg-card p-3">
            <UserAvatar name={m.display_name} path={m.avatar_url} frame={m.avatar_frame} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{m.display_name}</p>
              <p className="text-xs text-muted-foreground">
                Minecraft: <strong className="text-foreground">{m.minecraft_nick || "—"}</strong>
                {m.hasMedal && <span className="ml-2 font-semibold text-primary">com a medalha</span>}
              </p>
            </div>
            <Button
              size="sm"
              variant={m.hasMedal ? "outline" : "secondary"}
              disabled={toggle.isPending || (!m.hasMedal && !accepting)}
              onClick={() => toggle.mutate({ id: m.id, name: m.display_name, on: m.hasMedal })}
            >
              {m.hasMedal ? "Retirar medalha" : "Entregar medalha"}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
