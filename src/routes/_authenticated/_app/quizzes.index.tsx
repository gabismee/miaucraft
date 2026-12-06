import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Gamepad2, ImagePlus, Plus, Star, Trash2, Trophy, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { RankingList } from "@/components/quiz-ranking";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { StoredImage, UserAvatar } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { uploadImage } from "@/lib/media";
import { useMe } from "@/lib/me";
import { canModerate } from "@/lib/permissions";
import { cleanQuestions, type DraftQuestion, QUIZ_LIMITS, rankMembers } from "@/lib/quiz";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_app/quizzes/")({
  head: () => ({ meta: [{ title: "Quizzes — MiauCraft" }] }),
  component: Quizzes,
});

const emptyQuestion = (): DraftQuestion => ({ text: "", options: ["", ""], correct: 0 });
const pill = (active: boolean) =>
  cn(
    "rounded-full px-4 py-1.5 text-sm font-bold",
    active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-accent",
  );

function Quizzes() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"all" | "favorites" | "ranking">("all");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [questions, setQuestions] = useState<DraftQuestion[]>([emptyQuestion()]);

  const list = useQuery({
    queryKey: ["quizzes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quizzes")
        .select(
          "id, title, description, image_url, created_at, author_id, author:profiles!quizzes_author_id_fkey(id, display_name, avatar_url), quiz_questions(count), quiz_plays(count), quiz_favorites(user_id)",
        )
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });

  const plays = useQuery({
    queryKey: ["quiz-plays", "all"],
    enabled: tab === "ranking",
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_plays")
        .select("quiz_id, user_id, score, created_at, profile:profiles(id, display_name, avatar_url)")
        .limit(5000);
      if (error) throw error;
      return data;
    },
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["quizzes"] });
  const onError = (e: Error) => toast.error(e.message);
  const patch = (i: number, change: Partial<DraftQuestion>) =>
    setQuestions((qs) => qs.map((q, j) => (j === i ? { ...q, ...change } : q)));

  const create = useMutation({
    mutationFn: async () => {
      if (!me) return;
      if (title.trim().length < 2) throw new Error("Dê um nome ao quiz.");
      const cleaned = cleanQuestions(questions);
      const image_url = file ? await uploadImage(me.id, file) : null;
      const { data, error } = await supabase
        .from("quizzes")
        .insert({ author_id: me.id, title: title.trim(), description: description.trim(), image_url })
        .select("id")
        .single();
      if (error) throw new Error("Não foi possível criar o quiz.");
      const res = await supabase
        .from("quiz_questions")
        .insert(cleaned.map((q, position) => ({ quiz_id: data.id, position, text: q.text, options: q.options, correct: q.correct })));
      if (res.error) {
        await supabase.from("quizzes").delete().eq("id", data.id);
        throw new Error("Não foi possível guardar as perguntas do quiz.");
      }
    },
    onSuccess: () => {
      setTitle("");
      setDescription("");
      setFile(null);
      setQuestions([emptyQuestion()]);
      setOpen(false);
      toast.success("Quiz publicado!");
      refresh();
    },
    onError,
  });

  const favorite = useMutation({
    mutationFn: async (v: { quizId: string; on: boolean }) => {
      if (!me) return;
      const { error } = v.on
        ? await supabase.from("quiz_favorites").insert({ quiz_id: v.quizId, user_id: me.id })
        : await supabase.from("quiz_favorites").delete().eq("quiz_id", v.quizId).eq("user_id", me.id);
      if (error) throw new Error("Não foi possível favoritar o quiz.");
    },
    onSuccess: refresh,
    onError,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("quizzes").delete().eq("id", id);
      if (error) throw new Error("Não foi possível apagar o quiz.");
    },
    onSuccess: refresh,
    onError,
  });

  const shown = list.data?.filter((q) => tab !== "favorites" || q.quiz_favorites.some((f) => f.user_id === me?.id)) ?? [];
  const names = new Map((plays.data ?? []).map((p) => [p.user_id, p.profile]));

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link to="/feed" className="flex w-fit items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Publicações
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="title-marker text-3xl font-bold">Quizzes</h1>
        <Button variant={open ? "outline" : "gold"} onClick={() => setOpen((o) => !o)}>
          {open ? "Cancelar" : (<><Plus /> Criar quiz</>)}
        </Button>
      </div>

      {open && (
        <form
          className="space-y-4 rounded-sm border border-border bg-card p-4 shadow-block"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
        >
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nome do quiz" aria-label="Nome do quiz" maxLength={QUIZ_LIMITS.title} />
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Sobre o que é o quiz? (opcional)"
            aria-label="Descrição do quiz"
            rows={2}
            maxLength={QUIZ_LIMITS.description}
          />
          {questions.map((q, i) => (
            <fieldset key={i} className="space-y-2 rounded-sm bg-muted p-3">
              <legend className="sr-only">Pergunta {i + 1}</legend>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold">Pergunta {i + 1}</span>
                {questions.length > 1 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="ml-auto"
                    onClick={() => setQuestions(questions.filter((_, j) => j !== i))}
                  >
                    <Trash2 /> Tirar
                  </Button>
                )}
              </div>
              <Input
                value={q.text}
                onChange={(e) => patch(i, { text: e.target.value })}
                placeholder="Escreva a pergunta"
                aria-label={`Texto da pergunta ${i + 1}`}
                className="bg-card"
                maxLength={QUIZ_LIMITS.question}
              />
              <p className="text-xs text-muted-foreground">Marque a bolinha da resposta certa.</p>
              {q.options.map((o, k) => (
                <div key={k} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name={`correct-${i}`}
                    checked={q.correct === k}
                    onChange={() => patch(i, { correct: k })}
                    aria-label={`Resposta ${k + 1} é a certa (pergunta ${i + 1})`}
                    className="size-4 accent-primary"
                  />
                  <Input
                    value={o}
                    onChange={(e) => patch(i, { options: q.options.map((x, j) => (j === k ? e.target.value : x)) })}
                    placeholder={`Resposta ${k + 1}`}
                    aria-label={`Resposta ${k + 1} da pergunta ${i + 1}`}
                    className="bg-card"
                    maxLength={QUIZ_LIMITS.option}
                  />
                  {q.options.length > QUIZ_LIMITS.minOptions && (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Remover resposta ${k + 1} da pergunta ${i + 1}`}
                      onClick={() =>
                        patch(i, {
                          options: q.options.filter((_, j) => j !== k),
                          correct: q.correct === k ? 0 : q.correct > k ? q.correct - 1 : q.correct,
                        })
                      }
                    >
                      <X />
                    </Button>
                  )}
                </div>
              ))}
              {q.options.length < QUIZ_LIMITS.maxOptions && (
                <Button type="button" size="sm" variant="outline" onClick={() => patch(i, { options: [...q.options, ""] })}>
                  <Plus /> Adicionar resposta
                </Button>
              )}
            </fieldset>
          ))}
          <div className="flex flex-wrap items-center gap-2">
            {questions.length < QUIZ_LIMITS.maxQuestions && (
              <Button type="button" variant="outline" onClick={() => setQuestions([...questions, emptyQuestion()])}>
                <Plus /> Adicionar pergunta
              </Button>
            )}
            <label className="flex cursor-pointer items-center gap-2 rounded-full border border-input px-3 py-1.5 text-sm font-semibold hover:bg-muted">
              <ImagePlus className="size-4" /> Capa
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </label>
            {file && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                {file.name}
                <button type="button" onClick={() => setFile(null)} aria-label="Remover capa">
                  <X className="size-3" />
                </button>
              </span>
            )}
            <Button type="submit" className="ml-auto" disabled={create.isPending}>
              {create.isPending ? "Publicando…" : "Publicar quiz"}
            </Button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        <button aria-pressed={tab === "all"} className={pill(tab === "all")} onClick={() => setTab("all")}>
          Todos
        </button>
        <button aria-pressed={tab === "favorites"} className={pill(tab === "favorites")} onClick={() => setTab("favorites")}>
          Meus favoritos
        </button>
        <button aria-pressed={tab === "ranking"} className={pill(tab === "ranking")} onClick={() => setTab("ranking")}>
          Ranking geral
        </button>
      </div>

      {tab === "ranking" ? (
        <section className="rounded-sm border border-border bg-card p-4 shadow-block">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <Trophy className="size-5 text-gold" /> Ranking de pontos dos membros
          </h2>
          <p className="mb-3 text-sm text-muted-foreground">Soma da melhor pontuação de cada pessoa em cada quiz. Cada acerto vale 1 ponto.</p>
          {plays.isLoading ? (
            <p className="text-muted-foreground">Carregando…</p>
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
          {list.isLoading && <p className="text-muted-foreground">Carregando…</p>}
          {list.data && shown.length === 0 && (
            <p className="rounded-sm border border-border bg-card/60 p-8 text-center text-muted-foreground">
              {tab === "favorites" ? "Você ainda não favoritou nenhum quiz." : "Nenhum quiz por aqui ainda. Crie o primeiro!"}
            </p>
          )}
          <ul className="grid gap-4 sm:grid-cols-2">
            {shown.map((q) => {
              const fav = q.quiz_favorites.some((f) => f.user_id === me?.id);
              const played = q.quiz_plays[0]?.count ?? 0;
              const count = q.quiz_questions[0]?.count ?? 0;
              return (
                <li key={q.id} className="flex flex-col overflow-hidden rounded-sm border border-border bg-card shadow-block">
                  {q.image_url && (
                    <div className="max-h-40 overflow-hidden">
                      <StoredImage path={q.image_url} alt={`Capa do quiz ${q.title}`} />
                    </div>
                  )}
                  <div className="flex flex-1 flex-col gap-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="break-words text-xl font-semibold">{q.title}</h2>
                      {me && (q.author_id === me.id || canModerate(me.role)) && (
                        <button
                          aria-label={`Apagar quiz ${q.title}`}
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => {
                            if (window.confirm(`Apagar o quiz "${q.title}"?`)) remove.mutate(q.id);
                          }}
                        >
                          <Trash2 className="size-4" />
                        </button>
                      )}
                    </div>
                    {q.description && <p className="line-clamp-3 break-words text-sm text-muted-foreground">{q.description}</p>}
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <UserAvatar name={q.author?.display_name ?? "Jogador"} path={q.author?.avatar_url ?? null} className="size-5 rounded-full" />
                      {q.author?.display_name ?? "Jogador"} · {count} {count === 1 ? "pergunta" : "perguntas"}
                    </p>
                    <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
                      <span className="flex items-center gap-1 text-sm font-bold text-muted-foreground">
                        <Gamepad2 className="size-4" /> {played} {played === 1 ? "vez jogado" : "vezes jogado"}
                      </span>
                      <button
                        aria-pressed={fav}
                        aria-label={fav ? `Tirar ${q.title} dos favoritos` : `Favoritar ${q.title}`}
                        disabled={favorite.isPending}
                        onClick={() => favorite.mutate({ quizId: q.id, on: !fav })}
                        className={cn(
                          "flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-bold",
                          fav ? "bg-accent text-primary" : "text-muted-foreground hover:bg-muted",
                        )}
                      >
                        <Star className={cn("size-4", fav && "fill-primary")} /> {q.quiz_favorites.length}
                      </button>
                      <Button size="sm" className="ml-auto" asChild>
                        <Link to="/quizzes/$quizId" params={{ quizId: q.id }}>
                          Jogar
                        </Link>
                      </Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
