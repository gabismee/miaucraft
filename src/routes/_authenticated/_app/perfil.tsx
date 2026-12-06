import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Camera } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserAvatar } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { uploadImage } from "@/lib/media";
import { useMe } from "@/lib/me";
import { ROLE_LABEL } from "@/lib/permissions";
import { usernameFromAddress } from "@/lib/username";

export const Route = createFileRoute("/_authenticated/_app/perfil")({
  head: () => ({ meta: [{ title: "Meu perfil — SmiauP" }] }),
  component: Profile,
});

function Profile() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  useEffect(() => setName(me?.profile?.display_name ?? ""), [me?.profile?.display_name]);

  const save = useMutation({
    mutationFn: async (patch: { display_name?: string; avatar_url?: string }) => {
      if (!me) return;
      const { error } = await supabase.from("profiles").update(patch).eq("id", me.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Perfil atualizado!");
      qc.invalidateQueries();
    },
    onError: (e) => toast.error(e.message),
  });

  const avatar = useMutation({
    mutationFn: async (file: File) => {
      if (!me) return;
      const path = await uploadImage(me.id, file);
      await save.mutateAsync({ avatar_url: path });
    },
    onError: (e) => toast.error(e.message),
  });

  const blocks = useQuery({
    queryKey: ["blocks-detail"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_blocks")
        .select("blocked_id, blocked:profiles!user_blocks_blocked_id_fkey(display_name)")
        .limit(500);
      if (error) throw error;
      return data;
    },
  });

  const unblock = useMutation({
    mutationFn: async (id: string) => {
      if (!me) return;
      const { error } = await supabase.from("user_blocks").delete().eq("blocker_id", me.id).eq("blocked_id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["blocks"] });
      qc.invalidateQueries({ queryKey: ["blocks-detail"] });
      qc.invalidateQueries({ queryKey: ["unread"] });
    },
    onError: (e) => toast.error(e.message),
  });

  if (!me) return null;
  const current = me.profile?.display_name ?? "Jogador";

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="title-marker text-3xl font-bold">Meu perfil</h1>
      <section className="space-y-5 rounded-sm border-2 border-border bg-card p-5 shadow-block">
        <div className="flex items-center gap-4">
          <UserAvatar name={current} path={me.profile?.avatar_url ?? null} className="size-24 text-3xl" />
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Nick de entrada: {usernameFromAddress(me.email)} · Minecraft: {me.profile?.minecraft_nick || "—"} · <span className="font-semibold text-gold">{ROLE_LABEL[me.role]}</span>
            </p>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-input px-3 py-1.5 text-sm hover:bg-muted">
              <Camera className="size-4" /> {avatar.isPending ? "Enviando…" : "Trocar foto"}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) avatar.mutate(f);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
        </div>
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim().length < 2) {
              toast.error("O nome precisa ter pelo menos 2 letras.");
              return;
            }
            save.mutate({ display_name: name.trim() });
          }}
        >
          <Label htmlFor="name">Nome</Label>
          <div className="flex gap-2">
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
            <Button type="submit" disabled={save.isPending || name.trim() === current}>
              Salvar
            </Button>
          </div>
        </form>
      </section>

      <section className="space-y-3 rounded-sm border-2 border-border bg-card p-5">
        <h2 className="text-xl font-semibold">Usuários bloqueados</h2>
        {blocks.data?.length === 0 && <p className="text-sm text-muted-foreground">Você não bloqueou ninguém.</p>}
        {blocks.data?.map((b) => (
          <div key={b.blocked_id} className="flex items-center justify-between gap-2">
            <span>{b.blocked?.display_name ?? "Jogador"}</span>
            <Button size="sm" variant="outline" onClick={() => unblock.mutate(b.blocked_id)}>
              Desbloquear
            </Button>
          </div>
        ))}
      </section>
    </div>
  );
}
