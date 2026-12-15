import { MemberName } from "@/components/member-name";
import { Loading } from "@/components/loading";
import { friendlyError } from "@/lib/errors";
import { confirmAction } from "@/components/confirm";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Gamepad2, Pencil, Trash2, Trophy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ContentActions } from "@/components/content-actions";
import { ContentTypeBadge } from "@/components/content-type-badge";
import { QuizEditDialog } from "@/components/quiz-form";
import { RankingList } from "@/components/quiz-ranking";
import { Button } from "@/components/ui/button";
import { StoredImage, UserAvatar } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/me";
import { canModerate } from "@/lib/permissions";
import { isQuizSaved, rankMembers } from "@/lib/quiz";
import { cn } from "@/lib/utils";

const subPill = (active: boolean) =>
  cn(
    "rounded-full px-3 py-1 text-xs font-bold",
    active ? "bg-accent text-accent-foreground ring-1 ring-primary" : "bg-muted text-muted-foreground hover:bg-accent",
  );

/** Every quiz, newest first, with plays and the viewer's private save. */
export function useQuizzes() {
  return useQuery({
    queryKey: ["quizzes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quizzes")
        .select(
          "id, title, description, image_url, created_at, author_id, author:profiles!quizzes_author_id_fkey(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font), quiz_questions(id), quiz_plays(count), content_likes(user_id), content_reposts(user_id), content_saves(user_id), content_comments(count)",
        )
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });
}

export type QuizRow = NonNullable<ReturnType<typeof useQuizzes>["data"]>[number];

export const quizMatches = (q: QuizRow, term: string) =>
  !term || `${q.title} ${q.description}`.toLowerCase().includes(term.toLowerCase());

export function QuizCard({ quiz: q }: { quiz: QuizRow }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["quizzes"] });
  const onError = (e: Error) => toast.error(friendlyError(e));
  const [editOpen, setEditOpen] = useState(false);

  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("quizzes").delete().eq("id", q.id);
      if (error) throw new Error("Não foi possível apagar o quiz.");
    },
    onSuccess: refresh,
    onError,
  });

  const played = q.quiz_plays[0]?.count ?? 0;
  const count = q.quiz_questions.length;
  return (
    <article className="flex flex-col overflow-hidden rounded-sm border border-border bg-card shadow-block">
      {q.image_url && (
        <div className="max-h-40 overflow-hidden">
          <StoredImage path={q.image_url} alt={`Capa do quiz ${q.title}`} />
        </div>
      )}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <ContentTypeBadge kind="quiz" />
            <h2 className="mt-2 break-words text-xl font-semibold">{q.title}</h2>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {me && q.author_id === me.id && (
              <button
                aria-label={`Editar quiz ${q.title}`}
                title="Editar quiz"
                className="text-muted-foreground hover:text-primary"
                onClick={() => setEditOpen(true)}
              >
                <Pencil className="size-4" />
              </button>
            )}
            {me && (q.author_id === me.id || canModerate(me.role)) && (
              <button
                aria-label={`Apagar quiz ${q.title}`}
                className="text-muted-foreground hover:text-destructive"
                onClick={() => {
                  void confirmAction(`Apagar o quiz "${q.title}"?`).then((ok) => {
                    if (ok) remove.mutate();
                  });
                }}
              >
                <Trash2 className="size-4" />
              </button>
            )}
          </div>
        </div>
        {q.description && <p className="line-clamp-3 break-words text-sm text-muted-foreground">{q.description}</p>}
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <UserAvatar
            name={q.author?.display_name ?? "Jogador"}
            path={q.author?.avatar_url ?? null}
            frame={q.author?.avatar_frame ?? null}
            className="size-8 rounded-full"
          />
          <MemberName profile={q.author} /> · {count} {count === 1 ? "pergunta" : "perguntas"}
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
          <span className="flex items-center gap-1 text-sm font-bold text-muted-foreground">
            <Gamepad2 className="size-4" /> {played} {played === 1 ? "vez jogado" : "vezes jogado"}
          </span>
          <Button size="sm" className="ml-auto" asChild>
            <Link to="/quizzes/$quizId" params={{ quizId: q.id }}>
              Jogar
            </Link>
          </Button>
        </div>
        <div className="border-t border-border pt-2">
          <ContentActions kind="quiz" id={q.id} social={q} commentsLink />
        </div>
      </div>
      {me && q.author_id === me.id && <QuizEditDialog quizId={q.id} open={editOpen} onOpenChange={setEditOpen} />}
    </article>
  );
}

/** The quizzes (all or the viewer's saved ones) and the overall points ranking. */
export function QuizBrowser({ search }: { search: string }) {
  const { data: me } = useMe();
  const [tab, setTab] = useState<"all" | "saved" | "ranking">("all");
  const list = useQuizzes();

  const plays = useQuery({
    queryKey: ["quiz-plays", "all"],
    enabled: tab === "ranking",
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_plays")
        .select(
          "quiz_id, user_id, score, created_at, profile:profiles(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font)",
        )
        .limit(5000);
      if (error) throw error;
      return data;
    },
  });

  const shown = (list.data ?? []).filter((q) => quizMatches(q, search) && (tab !== "saved" || isQuizSaved(q, me?.id)));
  const names = new Map((plays.data ?? []).map((p) => [p.user_id, p.profile]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button aria-pressed={tab === "all"} className={subPill(tab === "all")} onClick={() => setTab("all")}>
          Todos
        </button>
        <Button
          variant="ghost"
          aria-pressed={tab === "saved"}
          className={subPill(tab === "saved")}
          onClick={() => setTab("saved")}
        >
          Salvos
        </Button>
        <button
          aria-pressed={tab === "ranking"}
          className={subPill(tab === "ranking")}
          onClick={() => setTab("ranking")}
        >
          Ranking geral
        </button>
      </div>
      {tab === "ranking" ? (
        <section className="rounded-sm border border-border bg-card p-4 shadow-block">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <Trophy className="size-5 text-gold" /> Ranking de pontos dos membros
          </h2>
          <p className="mb-3 text-sm text-muted-foreground">
            Soma da melhor pontuação de cada pessoa em cada quiz. Cada acerto vale 1 ponto.
          </p>
          {plays.isLoading ? (
            <Loading />
          ) : (
            <RankingList
              rows={rankMembers(plays.data ?? []).slice(0, 50)}
              profileOf={(id) => names.get(id) ?? null}
              myId={me?.id}
              emptyText="Ninguém jogou ainda."
            />
          )}
        </section>
      ) : (
        <>
          {list.isLoading && <Loading />}
          {list.data && shown.length === 0 && (
            <p className="rounded-sm border border-border bg-card/60 p-8 text-center text-muted-foreground">
              {search
                ? "Nenhum quiz encontrado."
                : tab === "saved"
                  ? "Você ainda não salvou nenhum quiz."
                  : "Nenhum quiz por aqui ainda. Crie o primeiro!"}
            </p>
          )}
          <ul className="grid gap-4 sm:grid-cols-2">
            {shown.map((q) => (
              <li key={q.id} className="flex">
                <div className="flex w-full [&>article]:w-full">
                  <QuizCard quiz={q} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
