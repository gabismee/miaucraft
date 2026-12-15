import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { confirmAction } from "@/components/confirm";
import { friendlyError } from "@/lib/errors";
import { CornerDownRight, Globe, Heart, Lock, Pencil, Reply, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AuthorLine, type Author } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/me";
import { canModerate, type WallPermission } from "@/lib/permissions";
import { cn } from "@/lib/utils";

const MAX = 500;

const PERMISSIONS: { id: WallPermission; label: string; hint: string; icon: typeof Globe }[] = [
  { id: "public", label: "Todos", hint: "Qualquer membro pode deixar recado.", icon: Globe },
  { id: "followers", label: "Seguidores", hint: "Só quem segue você pode deixar recado.", icon: Users },
  { id: "private", label: "Ninguém", hint: "Recados fechados: ninguém escreve, só você responde.", icon: Lock },
];

type Note = {
  id: string;
  content: string;
  created_at: string;
  edited_at: string | null;
  author_id: string;
  reply_to: string | null;
  author: Author;
  wall_message_likes: { user_id: string }[];
};

/** Wall of a profile: notes other members leave for its owner, with replies. */
export function ProfileWall({
  profileId,
  permission,
  canWrite,
}: {
  profileId: string;
  permission: string;
  canWrite: boolean;
}) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const mine = me?.id === profileId;
  const onError = (e: Error) => toast.error(friendlyError(e));

  const notes = useQuery({
    queryKey: ["wall", profileId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("wall_messages")
        .select(
          "id, content, created_at, edited_at, author_id, reply_to, wall_message_likes(user_id), author:profiles!wall_messages_author_id_fkey(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font)",
        )
        .eq("profile_id", profileId)
        .order("created_at", { ascending: false })
        .limit(400);
      if (error) throw error;
      return data as Note[];
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["wall", profileId] });

  const add = useMutation({
    mutationFn: async (v: { content: string; reply_to: string | null }) => {
      if (!me || !v.content.trim()) return;
      const { error } = await supabase.from("wall_messages").insert({
        profile_id: profileId,
        author_id: me.id,
        content: v.content.trim().slice(0, MAX),
        reply_to: v.reply_to,
      });
      if (error) throw new Error("Não foi possível deixar o recado.");
    },
    onSuccess: (_d, v) => {
      if (v.reply_to) {
        setReplyTo(null);
        setReplyText("");
      } else setText("");
      refresh();
    },
    onError,
  });

  const edit = useMutation({
    mutationFn: async (v: { id: string; content: string }) => {
      const { error } = await supabase.from("wall_messages").update({ content: v.content.trim().slice(0, MAX) }).eq("id", v.id);
      if (error) throw new Error("Não foi possível editar o recado.");
    },
    onSuccess: () => {
      setEditing(null);
      refresh();
    },
    onError,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("wall_messages").delete().eq("id", id);
      if (error) throw new Error("Não foi possível apagar o recado.");
    },
    onSuccess: refresh,
    onError,
  });

  const setPermission = useMutation({
    mutationFn: async (value: WallPermission) => {
      if (!me) return;
      const { error } = await supabase.from("profiles").update({ wall_permission: value }).eq("id", me.id);
      if (error) throw new Error("Não foi possível mudar a permissão dos recados.");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["member"] }),
    onError,
  });

  const likeNote = useMutation({
    mutationFn: async (v: { noteId: string; on: boolean }) => {
      if (!me) return;
      if (v.on) {
        const { error } = await supabase.from("wall_message_likes").insert({ wall_message_id: v.noteId, user_id: me.id });
        if (error) throw new Error("Não foi possível curtir o recado.");
      } else {
        const { error } = await supabase.from("wall_message_likes").delete().eq("wall_message_id", v.noteId).eq("user_id", me.id);
        if (error) throw new Error("Não foi possível descurtir o recado.");
      }
    },
    onSuccess: refresh,
    onError,
  });

  const all = notes.data ?? [];
  const threads = all.filter((n) => !n.reply_to);
  const repliesOf = (id: string) => all.filter((n) => n.reply_to === id).reverse();
  const current = PERMISSIONS.find((p) => p.id === permission) ?? PERMISSIONS[0]!;

  const body = (n: Note, isReply: boolean) => {
    const canEdit = me?.id === n.author_id;
    const canDelete = !!me && (canEdit || mine || canModerate(me.role));
    return (
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <AuthorLine author={n.author} at={n.created_at} />
          <div className="flex shrink-0 items-center gap-1 text-muted-foreground">
            {canWrite && !isReply && (
              <button
                aria-label="Responder recado"
                className="rounded-full p-1.5 hover:bg-muted hover:text-primary"
                onClick={() => {
                  setReplyTo(replyTo === n.id ? null : n.id);
                  setReplyText("");
                }}
              >
                <Reply className="size-4" />
              </button>
            )}
            {me && (
              <button
                aria-pressed={!!n.wall_message_likes.some((l) => l.user_id === me.id)}
                aria-label={!!n.wall_message_likes.some((l) => l.user_id === me.id) ? "Descurtir recado" : "Curtir recado"}
                disabled={likeNote.isPending}
                onClick={() => likeNote.mutate({ noteId: n.id, on: !n.wall_message_likes.some((l) => l.user_id === me.id) })}
                className="rounded-full p-1.5 hover:bg-muted hover:text-primary"
              >
                <Heart className="size-4" />
              </button>
            )}
            {canEdit && (
              <button
                aria-label="Editar recado"
                className="rounded-full p-1.5 hover:bg-muted hover:text-primary"
                onClick={() => {
                  setEditing(n.id);
                  setEditText(n.content);
                }}
              >
                <Pencil className="size-4" />
              </button>
            )}
            {canDelete && (
              <button
                aria-label="Apagar recado"
                className="rounded-full p-1.5 hover:bg-muted hover:text-destructive"
                onClick={() => void confirmAction("Apagar este recado?").then((ok) => { if (ok) remove.mutate(n.id); })}
              >
                <Trash2 className="size-4" />
              </button>
            )}
          </div>
        </div>
        {editing === n.id ? (
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (editText.trim()) edit.mutate({ id: n.id, content: editText });
            }}
          >
            <Textarea
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              maxLength={MAX}
              rows={2}
              aria-label="Editar recado"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>
                Cancelar
              </Button>
              <Button type="submit" size="sm" disabled={edit.isPending || !editText.trim()}>
                Salvar
              </Button>
            </div>
          </form>
        ) : (
          <p className="whitespace-pre-wrap break-words">
            {n.content}
            {n.edited_at && <span className="ml-2 text-xs text-muted-foreground">(editado)</span>}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {mine && (
        <div className="space-y-2 rounded-sm border border-border bg-card p-4">
          <p className="text-sm font-bold">Quem pode deixar recados para você?</p>
          <div className="flex flex-wrap gap-2">
            {PERMISSIONS.map((p) => (
              <button
                key={p.id}
                aria-pressed={permission === p.id}
                disabled={setPermission.isPending}
                onClick={() => permission !== p.id && setPermission.mutate(p.id)}
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold transition-colors",
                  permission === p.id
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                )}
              >
                <p.icon className="size-4" /> {p.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">{current.hint}</p>
        </div>
      )}

      {canWrite ? (
        <form
          className="space-y-2 rounded-sm border border-border bg-card p-4 shadow-block"
          onSubmit={(e) => {
            e.preventDefault();
            add.mutate({ content: text, reply_to: null });
          }}
        >
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={MAX}
            rows={2}
            aria-label="Recado"
            placeholder={mine ? "Escreva algo nos seus recados…" : "Deixe um recado…"}
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              {text.length}/{MAX}
            </span>
            <Button type="submit" disabled={add.isPending || !text.trim()}>
              Deixar recado
            </Button>
          </div>
        </form>
      ) : (
        <p className="flex items-center gap-2 rounded-sm border border-border bg-card p-4 text-sm text-muted-foreground">
          <Lock className="size-4 shrink-0" />
          {permission === "followers"
            ? "Só seguidores podem deixar recados aqui."
            : "Este perfil não está recebendo recados."}
        </p>
      )}

      {notes.data && threads.length === 0 && (
        <p className="rounded-sm border border-border bg-card p-8 text-center text-muted-foreground">
          {mine ? "Ninguém deixou recado para você ainda." : "Nenhum recado ainda."}
        </p>
      )}

      {threads.map((n) => {
        const replies = repliesOf(n.id);
        return (
          <article key={n.id} className="space-y-3 rounded-sm border border-border bg-card p-4">
            {body(n, false)}
            {(replies.length > 0 || replyTo === n.id) && (
              <div className="space-y-3 border-l-4 border-primary/40 pl-4">
                {replies.map((r) => (
                  <div key={r.id} className="rounded-sm bg-muted/60 p-3">
                    {body(r, true)}
                  </div>
                ))}
                {replyTo === n.id && (
                  <form
                    className="space-y-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      add.mutate({ content: replyText, reply_to: n.id });
                    }}
                  >
                    <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                      <CornerDownRight className="size-3.5" /> Respondendo {n.author?.display_name ?? "Jogador"}
                    </p>
                    <Textarea
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      maxLength={MAX}
                      rows={2}
                      aria-label="Resposta"
                      placeholder="Escreva uma resposta…"
                      autoFocus
                    />
                    <div className="flex justify-end gap-2">
                      <Button type="button" size="sm" variant="ghost" onClick={() => setReplyTo(null)}>
                        Cancelar
                      </Button>
                      <Button type="submit" size="sm" disabled={add.isPending || !replyText.trim()}>
                        Responder
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
