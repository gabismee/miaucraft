import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { SecretSantaDemo } from "@/components/secret-santa-demo";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/teste-amigo-secreto")({
  head: () => ({
    meta: [
      { title: "Prévia do Amigo Secreto — MiauCraft" },
      {
        name: "description",
        content: "Prévia interativa e fictícia do Amigo Secreto do MiauCraft, sem alterar o sorteio real.",
      },
      { property: "og:title", content: "Prévia do Amigo Secreto — MiauCraft" },
      {
        property: "og:description",
        content: "Teste a experiência do Amigo Secreto com dados fictícios, sem alterar o sorteio real.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SecretSantaDemoPage,
});

function SecretSantaDemoPage() {
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-10">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to="/">
            <ArrowLeft className="size-4" aria-hidden="true" /> Voltar ao início
          </Link>
        </Button>
        <div className="mt-4">
          <h1 className="title-marker text-3xl font-bold">Prévia do Amigo Secreto</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Teste os estados e a diferença entre membro e ADM usando somente dados fictícios.
          </p>
        </div>
        <SecretSantaDemo />
      </div>
    </main>
  );
}
