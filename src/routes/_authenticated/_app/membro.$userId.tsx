import { createFileRoute } from "@tanstack/react-router";
import { ProfileView } from "@/components/profile-view";

export const Route = createFileRoute("/_authenticated/_app/membro/$userId")({
  head: () => ({ meta: [
    { title: "Perfil do membro — MiauCraft" },
    { name: "description", content: "Conheça os posts, wikis e recados de um membro do MiauCraft." },
    { property: "og:title", content: "Perfil do membro — MiauCraft" },
    { property: "og:description", content: "Conheça os posts, wikis e recados de um membro do MiauCraft." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: (search: Record<string, unknown>): { aba?: "mural" } => (search["aba"] === "mural" ? { aba: "mural" } : {}),
  component: Member,
});

function Member() {
  const { userId } = Route.useParams();
  const { aba } = Route.useSearch();
  return <ProfileView key={userId} userId={userId} initialTab={aba === "mural" ? "wall" : "posts"} />;
}
