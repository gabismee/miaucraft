import { createFileRoute } from "@tanstack/react-router";
import { ProfileView } from "@/components/profile-view";
import { useMe } from "@/lib/me";

export const Route = createFileRoute("/_authenticated/_app/perfil")({
  head: () => ({ meta: [{ title: "Meu perfil — SmiauP" }] }),
  component: Profile,
});

function Profile() {
  const { data: me } = useMe();
  if (!me) return null;
  return <ProfileView userId={me.id} />;
}
