import { createFileRoute } from "@tanstack/react-router";
import { ProfileView } from "@/components/profile-view";

export const Route = createFileRoute("/_authenticated/_app/membro/$userId")({
  head: () => ({ meta: [{ title: "Perfil do membro — MiauCraft" }] }),
  validateSearch: (search: Record<string, unknown>): { aba?: "mural" } => (search["aba"] === "mural" ? { aba: "mural" } : {}),
  component: Member,
});

function Member() {
  const { userId } = Route.useParams();
  const { aba } = Route.useSearch();
  return <ProfileView key={userId} userId={userId} initialTab={aba === "mural" ? "wall" : "posts"} />;
}
