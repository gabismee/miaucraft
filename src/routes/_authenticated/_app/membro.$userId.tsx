import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Pickaxe } from "lucide-react";
import { PostList } from "@/components/post-list";
import { timeAgo, UserAvatar } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { ROLE_LABEL, topRole } from "@/lib/permissions";

export const Route = createFileRoute("/_authenticated/_app/membro/$userId")({
  head: () => ({ meta: [{ title: "Perfil do membro — SmiauP" }] }),
  component: Member,
});

function Member() {
  const { userId } = Route.useParams();

  const member = useQuery({
    queryKey: ["member", userId],
    queryFn: async () => {
      const [profile, roles] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", userId),
      ]);
      if (profile.error) throw profile.error;
      if (!profile.data) return null;
      return { ...profile.data, role: topRole((roles.data ?? []).map((r) => r.role)) };
    },
  });

  if (member.isLoading) return <p className="text-muted-foreground">Carregando…</p>;
  if (!member.data) return <p className="text-muted-foreground">Membro não encontrado.</p>;
  const m = member.data;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <section className="flex flex-wrap items-center gap-5 rounded-sm border-2 border-border bg-card p-6 shadow-block">
        <UserAvatar name={m.display_name} path={m.avatar_url} className="size-28 text-4xl" />
        <div className="min-w-0 space-y-2">
          <h1 className="truncate text-3xl font-bold">{m.display_name}</h1>
          <div className="flex flex-wrap gap-2 text-sm font-bold">
            <span className="rounded-full bg-accent px-3 py-1 text-accent-foreground">{ROLE_LABEL[m.role]}</span>
            <span className="flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-secondary-foreground">
              <Pickaxe className="size-4" /> {m.minecraft_nick || "sem nick do Minecraft"}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">Entrou {timeAgo(m.created_at)}</p>
        </div>
      </section>
      <h2 className="title-marker text-2xl font-bold">Publicações</h2>
      <PostList authorId={userId} emptyText="Este membro ainda não publicou nada." />
    </div>
  );
}
