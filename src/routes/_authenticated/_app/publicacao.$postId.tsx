import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { PostList } from "@/components/post-list";

export const Route = createFileRoute("/_authenticated/_app/publicacao/$postId")({
  head: () => ({ meta: [{ title: "Post — MiauCraft" }] }),
  component: PostPage,
});

function PostPage() {
  const { postId } = Route.useParams();
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link to="/feed" className="flex w-fit items-center gap-2 text-sm font-bold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Todos os posts
      </Link>
      <PostList postId={postId} emptyText="Este post não existe mais." />
    </div>
  );
}
