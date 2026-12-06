import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Check, Gamepad2, Star, Trophy, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ContentActions, ContentComments } from "@/components/content-actions";
import { RankingList } from "@/components/quiz-ranking";
import { Button } from "@/components/ui/button";
import { AuthorLine, StoredImage } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/me";
import { rankQuiz } from "@/lib/quiz";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_app/quizzes/$quizId")({
  head: () => ({ meta: [{ title: "Quiz — MiauCraft" }] }),
  component: QuizPage,
});

type Result = { score: number; total: number; correct: number[] };

function QuizPage() {
  const { quizId } = Route.useParams();
  const { data: me } = useMe();
  const qc = useQueryClient();
  // null = not playing; otherwise the answers chosen so far.
  const [answers, setAnswers] = useState<number[] | null>(null);
  const [result, setResult] = useState<(Result & { answers: number[] }) | null>(null);

  const quiz = useQuery({
    queryKey: ["quiz", quizId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quizzes")
        .select(
          "id, title, description, image_url, created_at, author_id, author:profiles!quizzes_author_id_fkey(id, display_name, avatar_url), quiz_questions(id, position, text, options), quiz_favorites(user_id), content_likes(user_id), content_reposts(user_id), content_saves(user_id), content_comments(count)",
        )
        .eq("id", quizId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const plays = useQuery({
    queryKey: ["quiz-plays", quizId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_plays")
        .select("quiz_id, user_id, score, created_at, profile:profiles(id, display_name, avatar_url)")
        .eq("quiz_id", quizId)
        .limit(5000);
      if (error) throw error;
      return data;
    },
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["quiz", quizId] });
    qc.invalidateQueries({ queryKey: ["quiz-plays"] });
    qc.invalidateQueries({ queryKey: ["quizzes"] });
  };

  // The database checks the answers and records the round; the browser never knows the right ones beforehand.
  const finish = useMutation({
    mutationFn: async (chosen: number[]) => {
      const { data, error } = await supabase.rpc("play_quiz", { _quiz: quizId, _answers: chosen });
      if (error) throw new Error("Não foi possível conferir as respostas. Tente de novo.");
      return { ...(data as unknown as Result), answers: chosen };
    },
    onSuccess: (r) => {
      setResult(r);
      setAnswers(null);
      refresh();
    },
    onError: (e) => {
      toast.error(e.message);
      setAnswers(null);
    },
  });

  const favorite = useMutation({
    mutationFn: async (on: boolean) => {
      if (!me) return;
      const { error } = on
        ? await supabase.from("quiz_favorites").insert({ quiz_id: quizId, user_id: me.id })
        : await supabase.from("quiz_favorites").delete().eq("quiz_id", quizId).eq("user_id", me.id);
      if (error) throw new Error("Não foi possível favoritar o quiz.");
    },
    onSuccess: refresh,
    onError: (e) => toast.error(e.message),
  });

  if (quiz.isLoading) return <p className="text-muted-foreground">Carregando…</p>;
  if (!quiz.data) return <p className="text-muted-foreground">Quiz não encontrado.</p>;
  const q = quiz.data;
  const questions = [...q.quiz_questions].sort((a, b) => a.position - b.position);
  const fav = q.quiz_favorites.some((f) => f.user_id === me?.id);
  const played = plays.data?.length ?? 0;
  const profiles = new Map((plays.data ?? []).map((p) => [p.user_id, p.profile]));
  const current = answers ? questions[answers.length] : undefined;

  const choose = (option: number) => {
    if (!answers) return;
    const next = [...answers, option];
    if (next.length >= questions.length) finish.mutate(next);
    else setAnswers(next);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link to="/feed" search={{ tipo: "quiz" }} className="flex w-fit items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Quizzes
      </Link>

      <section className="space-y-3 rounded-sm border border-border bg-card p-4 shadow-block">
        <AuthorLine author={q.author} at={q.created_at} />
        <h1 className="break-words text-3xl font-bold">{q.title}</h1>
        {q.description && <p className="whitespace-pre-wrap break-words text-muted-foreground">{q.description}</p>}
        {q.image_url && !answers && !result && <StoredImage path={q.image_url} alt={`Capa do quiz ${q.title}`} />}
        <div className="flex flex-wrap items-center gap-3 text-sm font-bold text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Gamepad2 className="size-4" /> {played} {played === 1 ? "vez jogado" : "vezes jogado"}
          </span>
          <button
            aria-pressed={fav}
            aria-label={fav ? "Tirar dos favoritos" : "Favoritar quiz"}
            disabled={favorite.isPending}
            onClick={() => favorite.mutate(!fav)}
            className={cn("flex items-center gap-1.5 rounded-full px-2.5 py-1", fav ? "bg-accent text-primary" : "hover:bg-muted")}
          >
            <Star className={cn("size-4", fav && "fill-primary")} />
            {q.quiz_favorites.length} {q.quiz_favorites.length === 1 ? "favorito" : "favoritos"}
          </button>
          <span>
            {questions.length} {questions.length === 1 ? "pergunta" : "perguntas"}
          </span>
        </div>
        <ContentActions kind="quiz" id={q.id} social={q} />
        {!answers && !result && (
          <Button variant="gold" size="lg" disabled={questions.length === 0} onClick={() => setAnswers([])}>
            <Gamepad2 /> Jogar
          </Button>
        )}
      </section>

      {answers && current && (
        <section className="space-y-4 rounded-sm border border-border bg-card p-4 shadow-block" aria-live="polite">
          <div>
            <p className="text-sm font-bold text-muted-foreground">
              Pergunta {answers.length + 1} de {questions.length}
            </p>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary transition-[width]" style={{ width: `${(answers.length / questions.length) * 100}%` }} />
            </div>
          </div>
          <h2 className="break-words text-2xl font-semibold">{current.text}</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {current.options.map((o, i) => (
              <Button
                key={i}
                variant="outline"
                className="h-auto min-h-12 justify-start whitespace-normal py-2 text-left"
                disabled={finish.isPending}
                onClick={() => choose(i)}
              >
                {o}
              </Button>
            ))}
          </div>
          <Button variant="ghost" size="sm" onClick={() => setAnswers(null)}>
            Desistir
          </Button>
        </section>
      )}
      {finish.isPending && <p className="text-muted-foreground">Conferindo as respostas…</p>}

      {result && (
        <section className="space-y-4 rounded-sm border border-border bg-card p-4 shadow-block">
          <div className="text-center">
            <Trophy className="mx-auto size-10 text-gold" />
            <p className="mt-2 font-display text-4xl font-bold">
              {result.score} de {result.total}
            </p>
            <p className="text-sm text-muted-foreground">
              Você fez {result.score} {result.score === 1 ? "ponto" : "pontos"}.
            </p>
          </div>
          <ul className="space-y-2">
            {questions.map((question, i) => {
              const mine = result.answers[i];
              const right = result.correct[i];
              const ok = mine === right;
              return (
                <li key={question.id} className="rounded-sm bg-muted p-3 text-sm">
                  <p className="flex items-start gap-2 font-bold">
                    {ok ? <Check className="mt-0.5 size-4 shrink-0 text-online" /> : <X className="mt-0.5 size-4 shrink-0 text-destructive" />}
                    <span className="break-words">{question.text}</span>
                  </p>
                  <p className="mt-1 break-words pl-6 text-muted-foreground">
                    Sua resposta: {mine === undefined ? "—" : question.options[mine]}
                    {!ok && right !== undefined && <> · Certa: {question.options[right]}</>}
                  </p>
                </li>
              );
            })}
          </ul>
          <Button
            onClick={() => {
              setResult(null);
              setAnswers([]);
            }}
          >
            Jogar de novo
          </Button>
        </section>
      )}

      <section className="rounded-sm border border-border bg-card p-4 shadow-block">
        <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold">
          <Trophy className="size-5 text-gold" /> Ranking deste quiz
        </h2>
        <RankingList
          rows={rankQuiz(plays.data ?? []).slice(0, 50)}
          profileOf={(id) => profiles.get(id) ?? null}
          myId={me?.id}
          emptyText="Ninguém jogou ainda. Seja a primeira pessoa!"
        />
      </section>

      <ContentComments kind="quiz" id={q.id} />
    </div>
  );
}
