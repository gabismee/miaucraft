import { useMutation, useQueryClient } from "@tanstack/react-query";
import { friendlyError } from "@/lib/errors";
import { ImagePlus, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { uploadImage } from "@/lib/media";
import { useMe } from "@/lib/me";
import { cleanQuestions, type DraftQuestion, QUIZ_LIMITS } from "@/lib/quiz";

const emptyQuestion = (): DraftQuestion => ({ text: "", options: ["", ""], correct: 0 });

/** The fields to create a quiz; `onDone` runs after it is published. */
export function QuizForm({ onDone }: { onDone: () => void }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [questions, setQuestions] = useState<DraftQuestion[]>([emptyQuestion()]);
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
      toast.success("Quiz publicado!");
      qc.invalidateQueries({ queryKey: ["quizzes"] });
      onDone();
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  return (
    <form
      className="space-y-4"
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
  );
}
