import { MemberName } from "@/components/member-name";
import { friendlyError } from "@/lib/errors";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ImagePlus, Pencil, Users, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { CommunityImage } from "@/components/community-image";
import { AdminCrown } from "@/components/role-badge";
import { ServerBadge, ServerPicker } from "@/components/server-tag";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { timeAgo, UserAvatar } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { COMMUNITY_LIMITS, membersLabel, sortMembers, useCommunityMembers } from "@/lib/communities";
import { uploadImage } from "@/lib/media";
import { useMe } from "@/lib/me";
import { useOnlineIds } from "@/lib/presence";
import { isServer, type ServerId } from "@/lib/servers";

type Community = Tables<"communities">;

const label = "text-xs font-bold uppercase tracking-wide text-muted-foreground";

/** Everything about a community in one place (picture, description, rules, people), and its edit form. */
export function CommunityInfo({
  open,
  onOpenChange,
  community,
  canEdit,
  onOpenMembers,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  community: Community;
  canEdit: boolean;
  onOpenMembers: () => void;
}) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const online = useOnlineIds();
  const members = useCommunityMembers(community.id);
  const list = sortMembers(members.data ?? [], online, community.created_by);
  const creator = list.find((m) => m.user_id === community.created_by);
  const [draft, setDraft] = useState<{
    name: string;
    topic: string;
    description: string;
    rules: string;
    server: ServerId;
    image: string | null;
    file: File | null;
  } | null>(null);

  const startEdit = () =>
    setDraft({
      name: community.name,
      topic: community.topic,
      description: community.description,
      rules: community.rules,
      server: isServer(community.server) ? community.server : "ambos",
      image: community.image_url,
      file: null,
    });

  const save = useMutation({
    mutationFn: async () => {
      if (!me || !draft) return;
      if (draft.name.trim().length < 2 || draft.topic.trim().length < 2) throw new Error("Informe o nome e o assunto da comunidade.");
      const image = draft.file ? await uploadImage(me.id, draft.file) : draft.image;
      const { error } = await supabase.rpc("update_community", {
        _id: community.id,
        _name: draft.name,
        _topic: draft.topic,
        _description: draft.description,
        _rules: draft.rules,
        _image_url: image ?? "",
        _server: draft.server,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setDraft(null);
      toast.success("Comunidade atualizada.");
      qc.invalidateQueries({ queryKey: ["community", community.id] });
      qc.invalidateQueries({ queryKey: ["communities"] });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const counter = (value: string, max: number) => (
    <p className="mt-1 text-right text-xs font-semibold text-muted-foreground tabular-nums">
      {value.length}/{max}
    </p>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setDraft(null);
        onOpenChange(o);
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        {draft ? (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate();
            }}
          >
            <DialogHeader>
              <DialogTitle>Editar comunidade</DialogTitle>
              <DialogDescription>Mude o nome, o assunto, a descrição, as regras e a imagem.</DialogDescription>
            </DialogHeader>
            <div className="flex flex-wrap items-center gap-3">
              {draft.file ? (
                <span className="text-xs text-muted-foreground">Nova imagem: {draft.file.name}</span>
              ) : (
                <CommunityImage path={draft.image} name={draft.name} className="size-16" />
              )}
              <label className="flex cursor-pointer items-center gap-2 rounded-full border border-input px-3 py-1.5 text-sm font-semibold hover:bg-muted">
                <ImagePlus className="size-4" /> Trocar imagem
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => setDraft({ ...draft, file: e.target.files?.[0] ?? null })}
                />
              </label>
              {(draft.file || draft.image) && (
                <Button type="button" size="sm" variant="ghost" onClick={() => setDraft({ ...draft, file: null, image: null })}>
                  <X /> Tirar imagem
                </Button>
              )}
            </div>
            <div>
              <Input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="Nome"
                aria-label="Nome da comunidade"
                maxLength={COMMUNITY_LIMITS.name}
              />
              {counter(draft.name, COMMUNITY_LIMITS.name)}
            </div>
            <div>
              <Input
                value={draft.topic}
                onChange={(e) => setDraft({ ...draft, topic: e.target.value })}
                placeholder="Assunto da comunidade"
                aria-label="Assunto da comunidade"
                maxLength={COMMUNITY_LIMITS.topic}
              />
              {counter(draft.topic, COMMUNITY_LIMITS.topic)}
            </div>
            <div>
              <Textarea
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                placeholder="Descrição"
                aria-label="Descrição da comunidade"
                maxLength={COMMUNITY_LIMITS.description}
                rows={3}
              />
              {counter(draft.description, COMMUNITY_LIMITS.description)}
            </div>
            <div>
              <Textarea
                value={draft.rules}
                onChange={(e) => setDraft({ ...draft, rules: e.target.value })}
                placeholder="Regras da comunidade"
                aria-label="Regras da comunidade"
                maxLength={COMMUNITY_LIMITS.rules}
                rows={5}
              />
              {counter(draft.rules, COMMUNITY_LIMITS.rules)}
            </div>
            <ServerPicker value={draft.server} onChange={(server) => setDraft({ ...draft, server })} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setDraft(null)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={save.isPending}>
                {save.isPending ? "Salvando…" : "Salvar"}
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-5">
            <DialogHeader className="items-center text-center sm:text-center">
              <CommunityImage path={community.image_url} name={community.name} className="size-32 rounded-lg" />
              <DialogTitle className="break-words text-2xl">{community.name}</DialogTitle>
              <DialogDescription className="flex flex-wrap items-center justify-center gap-2">
                <ServerBadge server={community.server} />
                <span>Assunto: {community.topic}</span>
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-md bg-muted p-2">
                <p className="text-lg font-bold tabular-nums">{list.length}</p>
                <p className="text-xs text-muted-foreground">{list.length === 1 ? "membro" : "membros"}</p>
              </div>
              <div className="rounded-md bg-muted p-2">
                <p className="text-lg font-bold tabular-nums">{list.filter((m) => online.has(m.user_id)).length}</p>
                <p className="text-xs text-muted-foreground">online agora</p>
              </div>
              <div className="rounded-md bg-muted p-2">
                <p className="truncate text-sm font-bold leading-7">{timeAgo(community.created_at)}</p>
                <p className="text-xs text-muted-foreground">criada</p>
              </div>
            </div>

            <section className="space-y-1">
              <h3 className={label}>Descrição</h3>
              <p className="whitespace-pre-wrap break-words text-sm">{community.description || "Sem descrição."}</p>
            </section>

            <section className="space-y-1">
              <h3 className={label}>Regras</h3>
              <p className="whitespace-pre-wrap break-words text-sm">
                {community.rules || "Esta comunidade ainda não tem regras escritas."}
              </p>
            </section>

            {creator && (
              <section className="space-y-1">
                <h3 className={label}>Criada por</h3>
                <Link
                  to="/membro/$userId"
                  params={{ userId: creator.user_id }}
                  className="flex w-fit items-center gap-2 text-sm font-bold hover:text-primary"
                >
                  <UserAvatar name={creator.profile?.display_name ?? "Jogador"} path={creator.profile?.avatar_url ?? null} frame={creator.profile?.avatar_frame ?? null} className="size-7 rounded-full" />
                  <MemberName profile={creator.profile} />
                  <AdminCrown userId={creator.user_id} />
                </Link>
              </section>
            )}

            <section className="space-y-2">
              <h3 className={label}>{membersLabel(list.length)}</h3>
              <div className="flex flex-wrap items-center gap-1.5">
                {list.slice(0, 10).map((m) => (
                  <Link key={m.user_id} to="/membro/$userId" params={{ userId: m.user_id }} title={m.profile?.display_name ?? "Jogador"}>
                    <UserAvatar name={m.profile?.display_name ?? "Jogador"} path={m.profile?.avatar_url ?? null} frame={m.profile?.avatar_frame ?? null} className="size-9 rounded-full" />
                  </Link>
                ))}
                {list.length > 10 && <span className="text-xs font-bold text-muted-foreground">+{list.length - 10}</span>}
              </div>
            </section>

            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={onOpenMembers}>
                <Users /> Ver membros
              </Button>
              {canEdit && (
                <Button onClick={startEdit}>
                  <Pencil /> Editar comunidade
                </Button>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
