import { createFileRoute } from "@tanstack/react-router";
import { ProfileView } from "@/components/profile-view";
import { useMe } from "@/lib/me";

export const Route = createFileRoute("/_authenticated/_app/perfil")({
  head: () => ({ meta: [
    { title: "Meu perfil — MiauCraft" },
    { name: "description", content: "Personalize seu perfil e veja seus posts e recados no MiauCraft." },
    { property: "og:title", content: "Meu perfil — MiauCraft" },
    { property: "og:description", content: "Personalize seu perfil e veja seus posts e recados no MiauCraft." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: (search: Record<string, unknown>): { aba?: "mural" } => (search["aba"] === "mural" ? { aba: "mural" } : {}),
  component: Profile,
});

function Profile() {
  const { data: me } = useMe();
  const { aba } = Route.useSearch();
  if (!me) return null;
  return <ProfileView key={aba ?? "posts"} userId={me.id} initialTab={aba === "mural" ? "wall" : "posts"} />;
}
