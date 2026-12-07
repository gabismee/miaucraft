import { useMutation, useQueryClient } from "@tanstack/react-query";
import { friendlyError } from "@/lib/errors";
import { ImagePlus, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { StoredImage } from "@/components/user-avatar";
import { uploadImage } from "@/lib/media";
import { useMe } from "@/lib/me";
import { cleanQuestions, type DraftQuestion, QUIZ_LIMITS, emptyDraftQuestion } from "@/lib/quiz";

type QuizFormProps = { onDone: () => void; quiz?: { id: string; title: string; description: string; image_url: string | null; questions: { id: string; text: string; options: string[]; correct: number; image_url: string | null }[] } };

/** The fields to create or edit a quiz; `onDone` runs after it is published/saved. */
export function QuizForm({ onDone, quiz }: QuizFormProps) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [title, setTitle] = useState(quiz?.title ?? "");
  const [description, setDescription] = useState(quiz?.description ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [editing, setEditing] = useState(!!quiz);
  const [questions, setQuestions] = useState<DraftQuestion[]>(
    quiz
      ? quiz.questions.map((q) => ({ text: q.text, options: q.options, correct: q.correct, image_url: q.image_url }))
      : [emptyDraftQuestion()]
  );
  // One chosen image file per question (keyed by question index while creating).
  const [questionFiles, setQuestionFiles] = useState<Record<number, File>>({});

  const patch = (i: number, change: Partial<DraftQuestion>) =>
    setQuestions((qs) => qs.map((q, j) => (j === i ? { ...q, ...change } : q)));

  const quizId = quiz?.id;

  const save = useMutation({
    mutationFn: async () => {
      if (!me) return;
      if (title.trim().length < 2) throw new Error("Dê um nome ao quiz.");
      const cleaned = cleanQuestions(questions);

      let id = quizId;
      if (!id) {
        const image_url = file ? await uploadImage(me.id, file) : null;
        const { data, error } = await supabase
          .from("quizzes")
          .insert({ author_id: me.id, title: title.trim(), description: description.trim(), image_url })
          .select("id")
          .single();
        if (error) throw new Error("Não foi possível criar o quiz.");
        id = data.id;
      } else {
        const image_url = file ? await uploadImage(me.id, file) : quiz?.image_url ?? null;
        const { error } = await supabase
          .from("quizzes")
          .update({ title: title.trim(), description: description.trim(), image_url })
          .eq("id", id);
        if (error) throw new Error("Não foi possível salvar o quiz.");
      }

      // Replace all questions: delete the old ones and insert the current ones.
      if (quizId) {
        const { error } = await supabase.from("quiz_questions").delete().eq("quiz_id", quizId);
        if (error) throw new Error("Não foi possível atualizar as perguntas do quiz.");
      }

      const cleanedWithImages = await Promise.all(
        cleaned.map(async (q, position) => {
          let image_url = q.image_url;
          const up = questionFiles[position];
          if (up) image_url = await uploadImage(me.id, up);
          return { quiz_id: id!, position, text: q.text, options: q.options, correct: q.correct, image_url };
        })
      );

      const res = await supabase.from("quiz_questions").insert(cleanedWithImages);
      if (res.error) {
        if (!quizId) await supabase.from("quizzes").delete().eq("id", id!);
        throw new Error("Não foi possível guardar as perguntas do quiz.");
      }

      // Recalculate every play of this quiz against the new correct answers.
      if (quizId) {
        await supabase.rpc("recalc_quiz_plays", { _quiz: quizId });
      }
    },
    onSuccess: () => {
      setTitle("");
      setDescription("");
      setFile(null);
      setQuestionFiles({});
      setQuestions(quiz ? questions : [emptyDraftQuestion()]);
      setEditing(!!quiz);
      toast.success(quiz ? "Quiz atualizado!" : "Quiz publicado!");
      qc.invalidateQueries({ queryKey: ["quizzes"] });
      qc.invalidateQueries({ queryKey: ["quiz"] });
      onDone();
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <Input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Nome do quiz"
        aria-label="Nome do quiz"
        maxLength={QUIZ_LIMITS.title}
      />
      <Textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Sobre o que é o quiz? (opcional)"
        aria-label="Descrição do quiz"
        rows={2}
        maxLength={QUIZ_LIMITS.description}
      />
      {questions.map((q, i) => {
        const file = questionFiles[i];
        return (
          <fieldset key={i} className="space-y-2 rounded-sm bg-muted p-3">
            <legend className="sr-only">Pergunta {i + 1}</legend>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold">Pergunta {i + 1}</span>
              {questions.length > 1 && (
                <Button type="button" size="sm" variant="ghost" className="ml-auto" onClick={() => setQuestions(questions.filter((_, j) => j !== i))}>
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
            <label className="flex cursor-pointer items-center gap-2 rounded-full border border-input px-3 py-1.5 text-xs font-semibold hover:bg-muted">
              <ImagePlus className="size-3" /> Imagem da pergunta
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => setQuestionFiles({ ...questionFiles, [i]: e.target.files?.[0] ?? null })} />
            </label>
            {file && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                {file.name}
                <button type="button" onClick={() => setQuestionFiles({ ...questionFiles, [i]: null })} aria-label="Remover imagem da pergunta">
                  <X className="size-3" />
                </button>
              </span>
            )}
            {!file && q.image_url && (
              <div className="flex items-center gap-2 mt-2">
                <StoredImage path={q.image_url} alt={`Imagem da pergunta ${i + 1}`} className="h-16 w-16 rounded-sm border border-border object-cover shrink-0" />
                <button type="button" onClick={() => patch(i, { image_url: null })} aria-label="Remover imagem da pergunta" className="text-xs text-muted-foreground underline underline-offset-4 hover:text-destructive">
                  Remover imagem salva
                </button>
              </div>
            )}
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
        );
      })}
      <div className="flex flex-wrap items-center gap-2">
        {questions.length < QUIZ_LIMITS.maxQuestions && (
          <Button type="button" variant="outline" onClick={() => setQuestions([...questions, emptyDraftQuestion()])}>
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
        <Button type="submit" className="ml-auto" disabled={save.isPending}>
          {save.isPending ? quiz ? "Atualizando…" : "Publicando…" : quiz ? "Salvar quiz" : "Publicar quiz"}
        </Button>
      </div>
    </form>
  );
}
