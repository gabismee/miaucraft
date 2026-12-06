import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AuthorLine } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/me";
import { canModerate } from "@/lib/permissions";

const MAX = 500;

/** Wall of a profile: short notes other members leave for its owner. */
export function ProfileWall({ profileId }: { profileId: string }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const mine = me?.id === profileId;

  const notes = useQuery({
    queryKey: ["wall", profileId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("wall_messages")
        .select("id, content, created_at, author_id, author:profiles!wall_messages_author_id_fkey(id, display_name, avatar_url)")
        .eq("profile_id", profileId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["wall", profileId] });

  const add = useMutation({
    mutationFn: async () => {
      if (!me || !text.trim()) return;
      const { error } = await supabase
        .from("wall_messages")
        .insert({ profile_id: profileId, author_id: me.id, content: text.trim().slice(0, MAX) });
      if (error) throw new Error("Não foi possível deixar o recado neste perfil.");
    },
    onSuccess: () => {
      setText("");
      refresh();
    },
    onError: (e) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("wall_messages").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <form
        className="space-y-2 rounded-sm border-2 border-border bg-card p-4 shadow-block"
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate();
        }}
      >
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MAX}
          rows={2}
          aria-label="Recado"
          placeholder={mine ? "Escreva algo no seu mural…" : "Deixe um recado…"}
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
      {notes.data?.length === 0 && (
        <p className="rounded-sm border-2 border-dashed border-border bg-card/60 p-8 text-center text-muted-foreground">
          {mine ? "Ninguém deixou recado no seu mural ainda." : "Nenhum recado ainda. Seja a primeira pessoa!"}
        </p>
      )}
      {notes.data?.map((n) => (
        <article key={n.id} className="space-y-2 rounded-sm border-2 border-border bg-card p-4">
          <div className="flex items-start justify-between gap-2">
            <AuthorLine author={n.author} at={n.created_at} />
            {me && (n.author_id === me.id || mine || canModerate(me.role)) && (
              <button aria-label="Apagar recado" onClick={() => remove.mutate(n.id)}>
                <Trash2 className="size-4 text-muted-foreground hover:text-destructive" />
              </button>
            )}
          </div>
          <p className="whitespace-pre-wrap break-words">{n.content}</p>
        </article>
      ))}
    </div>
  );
}
