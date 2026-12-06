import { createFileRoute } from "@tanstack/react-router";
import { ProfileView } from "@/components/profile-view";

export const Route = createFileRoute("/_authenticated/_app/membro/$userId")({
  head: () => ({ meta: [{ title: "Perfil do membro — SmiauP" }] }),
  component: Member,
});

function Member() {
  const { userId } = Route.useParams();
  return <ProfileView userId={userId} />;
}
