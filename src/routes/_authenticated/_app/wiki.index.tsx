import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BookOpen, ImagePlus, Plus, Search, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { uploadImage, useSignedUrl } from "@/lib/media";
import { useMe } from "@/lib/me";
import { cn } from "@/lib/utils";
import { WIKI_LIMITS } from "@/lib/wiki";

export const Route = createFileRoute("/_authenticated/_app/wiki/")({
  head: () => ({ meta: [{ title: "Wiki — MiauCraft" }] }),
  component: Wiki,
});

function Cover({ path, title }: { path: string | null; title: string }) {
  const url = useSignedUrl(path);
  return url ? (
    <img src={url} alt="" className="aspect-[4/3] w-full object-cover" />
  ) : (
    <div className="flex aspect-[4/3] w-full items-center justify-center bg-accent font-display text-5xl font-bold text-accent-foreground">
      {title.slice(0, 1).toUpperCase()}
    </div>
  );
}

function Wiki() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const list = useQuery({
    queryKey: ["wiki"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("wiki_entries")
        .select("id, title, category, image_url, updated_at, author:profiles(id, display_name)")
        .order("title")
        .limit(500);
      if (error) throw error;
      return data;
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      if (!me) return null;
      if (title.trim().length < 2) throw new Error("Dê um título à página.");
      if (!body.trim()) throw new Error("Escreva o conteúdo da página.");
      const image_url = file ? await uploadImage(me.id, file) : null;
      const { data, error } = await supabase
        .from("wiki_entries")
        .insert({ author_id: me.id, title: title.trim(), category: newCategory.trim(), body: body.trim(), image_url })
        .select("id")
        .single();
      if (error) throw new Error("Não foi possível criar a página.");
      return data.id;
    },
    onSuccess: (id) => {
      qc.invalidateQueries({ queryKey: ["wiki"] });
      if (id) navigate({ to: "/wiki/$entryId", params: { entryId: id } });
    },
    onError: (e) => toast.error(e.message),
  });

  const categories = [...new Set((list.data ?? []).map((e) => e.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const term = search.trim().toLowerCase();
  const shown = (list.data ?? []).filter(
    (e) => (!category || e.category === category) && (!term || e.title.toLowerCase().includes(term) || e.category.toLowerCase().includes(term)),
  );
  const pill = (active: boolean) =>
    cn(
      "rounded-full px-4 py-1.5 text-sm font-bold",
      active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-accent",
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="title-marker text-3xl font-bold">Wiki</h1>
        <Button variant={open ? "outline" : "gold"} onClick={() => setOpen((o) => !o)}>
          {open ? "Cancelar" : (<><Plus /> Nova página</>)}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">Páginas feitas pelos membros: guias, personagens, construções, regras do servidor e o que mais quiser registrar.</p>

      {open && (
        <form
          className="space-y-3 rounded-sm border border-border bg-card p-4 shadow-block"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
        >
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título (ex.: Como fazer uma farm de ferro)" aria-label="Título da página" maxLength={WIKI_LIMITS.title} />
          <Input
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            placeholder="Categoria (ex.: Guias, Construções, Personagens)"
            aria-label="Categoria da página"
            maxLength={WIKI_LIMITS.category}
            list="wiki-categories"
          />
          <datalist id="wiki-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Escreva o conteúdo da página…"
            aria-label="Conteúdo da página"
            rows={10}
            maxLength={WIKI_LIMITS.body}
          />
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-full border border-input px-3 py-1.5 text-sm font-semibold hover:bg-muted">
              <ImagePlus className="size-4" /> Imagem de capa
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </label>
            {file && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                {file.name}
                <button type="button" onClick={() => setFile(null)} aria-label="Remover imagem">
                  <X className="size-3" />
                </button>
              </span>
            )}
            <Button type="submit" className="ml-auto" disabled={create.isPending}>
              {create.isPending ? "Criando…" : "Criar página"}
            </Button>
          </div>
        </form>
      )}

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Procurar na wiki" aria-label="Procurar na wiki" className="pl-9" />
      </div>
      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button aria-pressed={!category} className={pill(!category)} onClick={() => setCategory(null)}>
            Tudo
          </button>
          {categories.map((c) => (
            <button key={c} aria-pressed={category === c} className={pill(category === c)} onClick={() => setCategory(c)}>
              {c}
            </button>
          ))}
        </div>
      )}

      {list.isLoading && <p className="text-muted-foreground">Carregando…</p>}
      {list.data && shown.length === 0 && (
        <p className="flex flex-col items-center gap-2 rounded-sm border border-border bg-card/60 p-8 text-center text-muted-foreground">
          <BookOpen className="size-8" />
          {list.data.length === 0 ? "A wiki ainda está vazia. Crie a primeira página!" : "Nenhuma página encontrada."}
        </p>
      )}
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
        {shown.map((e) => (
          <li key={e.id}>
            <Link
              to="/wiki/$entryId"
              params={{ entryId: e.id }}
              className="block overflow-hidden rounded-sm border border-border bg-card shadow-block hover:border-primary"
            >
              <Cover path={e.image_url} title={e.title} />
              <div className="p-3">
                <h2 className="line-clamp-2 break-words font-semibold">{e.title}</h2>
                <p className="truncate text-xs text-muted-foreground">
                  {e.category ? `${e.category} · ` : ""}
                  {e.author?.display_name ?? "Jogador"}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
