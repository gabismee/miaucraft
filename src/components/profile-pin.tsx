import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { friendlyError } from "@/lib/errors";
import { Pin, PinOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/me";
import { canPinContent } from "@/lib/profile-pin";

export function useProfilePin(userId: string | undefined) {
  return useQuery({
    queryKey: ["profile-pin", userId],
    enabled: !!userId,
    queryFn: async () => {
      if (!userId) return null;
      const { data, error } = await supabase.from("profile_pins").select("post_id, wiki_id").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function ProfilePinButton({ kind, id, authorId }: { kind: "post" | "wiki"; id: string; authorId: string }) {
  const { data: me } = useMe();
  const pin = useProfilePin(me?.id);
  const qc = useQueryClient();
  const pinned = (kind === "post" ? pin.data?.post_id : pin.data?.wiki_id) === id;
  const toggle = useMutation({
    mutationFn: async () => {
      if (!me) return;
      const { error } = pinned
        ? await supabase.from("profile_pins").delete().eq("user_id", me.id)
        : await supabase.from("profile_pins").upsert({ user_id: me.id, post_id: kind === "post" ? id : null, wiki_id: kind === "wiki" ? id : null });
      if (error) throw new Error("Não foi possível atualizar o destaque do perfil.");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile-pin", me?.id] });
      toast.success(pinned ? "Destaque retirado." : "Fixado no topo do seu perfil.");
    },
    onError: (e) => toast.error(friendlyError(e)),
  });
  if (!canPinContent(me?.id, { author_id: authorId })) return null;
  const label = pinned ? "Desafixar do perfil" : "Fixar no perfil";
  return <Button variant="ghost" size="icon" aria-label={label} title={label} aria-pressed={pinned} disabled={pin.isLoading || pin.isError || toggle.isPending} onClick={() => toggle.mutate()} className={pinned ? "text-primary" : "text-muted-foreground"}>{pinned ? <PinOff /> : <Pin />}</Button>;
}