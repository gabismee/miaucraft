import { MemberName } from "@/components/member-name";
import { Loading } from "@/components/loading";
import { friendlyError } from "@/lib/errors";
import { confirmAction } from "@/components/confirm";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CornerDownRight,
  Heart,
  MessageSquare,
  Pencil,
  Reply,
  Repeat2,
  Trash2,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { LikeButton } from "@/components/like-button";
import { PollBars } from "@/components/poll-bars";
import { ContentTypeBadge } from "@/components/content-type-badge";
import { PostedSticker } from "@/components/post-extras";
import { songOf } from "@/components/profile-edit";
import { LazyMusic } from "@/components/profile-music";
import { SpotifyMusic } from "@/components/spotify-music";
import { AudioMessage } from "@/components/voice-message";
import { CommentAudio } from "@/components/comment-audio";
import { ProfilePinButton } from "@/components/profile-pin";
import { RichEditor, RichText } from "@/components/rich-text";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type Author, AuthorLine, StoredImage, timeAgo } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/me";
import { useSignedUrl } from "@/lib/media";
import { canModerate } from "@/lib/permissions";
import { postHasSomething } from "@/lib/posts";
import { plainText, POST_MAX_CHARS } from "@/lib/rich-text";
import { cn } from "@/lib/utils";

const fail = (e: unknown) => toast.error(friendlyError(e));

const POST_SELECT =
  "id, content, image_url, sticker_id, sticker:stickers(id, image_url, name), audio_url, audio_seconds, music_track_id, music_title, music_artist, music_preview_url, music_artwork_url, music_youtube_id, music_spotify_id, music_start, music_length, created_at, edited_at, author_id, repost_of, author:profiles!posts_author_id_fkey(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font), post_comments(count), post_likes(user_id), post_saves(user_id), post_images(id, image_url, position), poll_options(id, label, position, poll_votes(user_id, voter:profiles(display_name)))";

type PostRow = {
  id: string;
  content: string;
  image_url: string | null;
  sticker_id: string | null;
  sticker: { id: string; image_url: string; name: string } | null;
  audio_url: string | null;
  audio_seconds: number | null;
  music_track_id: number | null;
  music_title: string | null;
  music_artist: string | null;
  music_preview_url: string | null;
  music_artwork_url: string | null;
  music_youtube_id: string | null;
  music_spotify_id: string | null;
  music_start: number;
  music_length: number;
  created_at: string;
  edited_at: string | null;
  author_id: string;
  repost_of: string | null;
  author: Author;
  post_comments: { count: number }[];
  post_likes: { user_id: string }[];
  /** Only the signed-in member's own save is ever visible here. */
  post_saves: { user_id: string }[];
  post_images: { id: string; image_url: string; position: number }[];
  poll_options: {
    id: string;
    label: string;
    position: number;
    poll_votes: { user_id: string; voter?: { display_name: string } | null }[];
  }[];
};

type Filter = {
  /** Only this member's posts and reposts. */
  authorId?: string;
  /** Only posts from these members (the people someone follows). */
  authorIds?: string[];
  /** A single post. */
  postId?: string;
  excludePostId?: string;
  /** Only the publications the signed-in member saved. */
  saved?: boolean;
  /** Only normal publications, or only the ones with an enquete. */
  kind?: "post" | "poll";
  /** Only publications whose text contains these words. */
  search?: string;
  /** Other things (quizzes, wikis) shown among the publications, by date. */
  extras?: FeedExtra[];
};

export type FeedExtra = { key: string; at: string; node: ReactNode };

/** Makes typed words safe to use inside a "contains" search. */
const likePattern = (words: string) => `%${words.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

const pill = "flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold transition-transform active:scale-90";

/** Posts (newest first) with likes, reposts, polls and comments. */
export function PostList({
  authorId,
  authorIds,
  postId,
  excludePostId,
  saved,
  kind,
  search = "",
  extras,
  emptyText,
}: Filter & { emptyText: string }) {
  const posts = useQuery({
    queryKey: ["posts", authorId ?? postId ?? authorIds ?? (saved ? "saved" : "all"), search],
    queryFn: async () => {
      if (authorIds && authorIds.length === 0) return { rows: [], byId: {}, reposts: [] };
      let savedIds: string[] | null = null;
      if (saved) {
        const res = await supabase
          .from("post_saves")
          .select("post_id")
          .order("created_at", { ascending: false })
          .limit(50);
        if (res.error) throw res.error;
        savedIds = res.data.map((r) => r.post_id);
        if (savedIds.length === 0) return { rows: [], byId: {}, reposts: [] };
      }
      let q = supabase.from("posts").select(POST_SELECT).order("created_at", { ascending: false }).limit(50);
      if (savedIds) q = q.in("id", savedIds);
      if (authorId) q = q.eq("author_id", authorId);
      if (authorIds) q = q.in("author_id", authorIds);
      if (postId) q = q.eq("id", postId);
      if (search) q = q.ilike("content", likePattern(search));
      const { data, error } = await q;
      if (error) throw error;
      let rows = data as unknown as PostRow[];
      // Saved publications appear in the order they were saved, newest first.
      if (savedIds) {
        const order = savedIds;
        rows = [...rows].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
      }

      // A repost shows the original publication, so fetch the originals that are not in the list yet.
      const have = new Set(rows.map((r) => r.id));
      const missing = [...new Set(rows.flatMap((r) => (r.repost_of && !have.has(r.repost_of) ? [r.repost_of] : [])))];
      let originals: PostRow[] = [];
      if (missing.length > 0) {
        const res = await supabase.from("posts").select(POST_SELECT).in("id", missing);
        if (res.error) throw res.error;
        originals = res.data as unknown as PostRow[];
      }
      const byId = Object.fromEntries([...rows, ...originals].map((p) => [p.id, p])) as Record<string, PostRow>;

      const targets = [...new Set(rows.map((r) => r.repost_of ?? r.id))];
      let reposts: { repost_of: string | null; author_id: string }[] = [];
      if (targets.length > 0) {
        const res = await supabase.from("posts").select("repost_of, author_id").in("repost_of", targets).limit(5000);
        if (res.error) throw res.error;
        reposts = res.data;
      }
      return { rows, byId, reposts };
    },
  });

  const cards: FeedExtra[] = (posts.data?.rows ?? []).flatMap((row) => {
    if (row.id === excludePostId) return [];
    const post = row.repost_of ? posts.data?.byId[row.repost_of] : row;
    if (!post) return [];
    if (kind && post.poll_options.length > 0 !== (kind === "poll")) return [];
    return [
      {
        key: row.id,
        at: row.created_at,
        node: (
          <PostCard
            post={post}
            repostedBy={row.repost_of ? { author: row.author, at: row.created_at } : null}
            reposters={(posts.data?.reposts ?? []).filter((r) => r.repost_of === post.id).map((r) => r.author_id)}
          />
        ),
      },
    ];
  });
  // Without extras the publications keep the order they came in (saved ones: by when they were saved).
  const items = extras?.length ? [...cards, ...extras].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)) : cards;

  return (
    <div className="space-y-5">
      {posts.isLoading && <Loading />}
      {posts.isError && <p className="text-destructive">Não foi possível carregar os posts.</p>}
      {posts.data && items.length === 0 && (
        <p className="rounded-sm border border-border bg-card/60 p-8 text-center text-muted-foreground">{emptyText}</p>
      )}
      {posts.data && items.map((item) => <div key={item.key}>{item.node}</div>)}
    </div>
  );
}

function PostCard({
  post: p,
  repostedBy,
  reposters,
}: {
  post: PostRow;
  repostedBy: { author: Author; at: string } | null;
  reposters: string[];
}) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["posts"] });
  const liked = !!me && p.post_likes.some((l) => l.user_id === me.id);
  const reposted = !!me && reposters.includes(me.id);
  const isSaved = p.post_saves.length > 0;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(p.content);
  const letters = plainText(draft).trim().length;
  const song = songOf(p);

  // Only the person who wrote the publication can change its text.
  const edit = useMutation({
    mutationFn: async () => {
      const hasPoll = p.poll_options.length > 0;
      const images = (p.post_images?.length ?? 0) + (p.image_url ? 1 : 0);
      if (hasPoll ? !letters : !postHasSomething({ letters, images, sticker: !!p.sticker, audio: !!p.audio_url, music: !!(song || p.music_spotify_id) })) throw new Error("O post não pode ficar sem texto.");
      if (letters > POST_MAX_CHARS) throw new Error(`O texto pode ter no máximo ${POST_MAX_CHARS} letras.`);
      const { error } = await supabase
        .from("posts")
        .update({ content: letters ? draft : "" })
        .eq("id", p.id);
      if (error) throw new Error("Não foi possível salvar o post.");
    },
    onSuccess: () => {
      setEditing(false);
      refresh();
    },
    onError: fail,
  });

  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("posts").delete().eq("id", p.id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: fail,
  });

  const like = useMutation({
    mutationFn: async () => {
      if (!me) return;
      const { error } = liked
        ? await supabase.from("post_likes").delete().eq("post_id", p.id).eq("user_id", me.id)
        : await supabase.from("post_likes").insert({ post_id: p.id, user_id: me.id });
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: fail,
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!me) return;
      const { error } = isSaved
        ? await supabase.from("post_saves").delete().eq("post_id", p.id).eq("user_id", me.id)
        : await supabase.from("post_saves").insert({ post_id: p.id, user_id: me.id });
      if (error) throw new Error("Não foi possível salvar o post.");
      toast.success(isSaved ? "Removido dos salvos." : "Post salvo. Veja em Posts → Salvos.");
    },
    onSuccess: refresh,
    onError: fail,
  });

  const repost = useMutation({
    mutationFn: async () => {
      if (!me) return;
      const { error } = reposted
        ? await supabase.from("posts").delete().eq("repost_of", p.id).eq("author_id", me.id)
        : await supabase.from("posts").insert({ author_id: me.id, repost_of: p.id });
      if (error) throw error;
      toast.success(reposted ? "Republicação desfeita." : "Republicado no seu perfil!");
    },
    onSuccess: refresh,
    onError: fail,
  });

  return (
    <article className="space-y-3 rounded-sm border border-border bg-card p-4 shadow-block">
      {repostedBy && (
        <p className="flex items-center gap-1.5 text-xs font-bold text-secondary-foreground">
          <Repeat2 className="size-4" />
          {repostedBy.author ? (
            <Link to="/membro/$userId" params={{ userId: repostedBy.author.id }} className="hover:underline">
              <MemberName profile={repostedBy.author} />
            </Link>
          ) : (
            "Jogador"
          )}{" "}
          republicou · {timeAgo(repostedBy.at)}
        </p>
      )}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-2">
          <ContentTypeBadge kind={p.poll_options.length > 0 ? "poll" : "post"} />
          <AuthorLine author={p.author} at={p.created_at} />
        </div>
        {me && (p.author_id === me.id || canModerate(me.role)) && (
          <div className="flex shrink-0">
            {!repostedBy && p.author_id === me.id && <ProfilePinButton kind="post" id={p.id} authorId={p.author_id} />}
            {p.author_id === me.id && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Editar post"
                onClick={() => {
                  setDraft(p.content);
                  setEditing((v) => !v);
                }}
              >
                <Pencil />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Excluir post"
              onClick={() => {
                void confirmAction("Excluir este post?").then((ok) => {
                  if (ok) remove.mutate();
                });
              }}
            >
              <Trash2 />
            </Button>
          </div>
        )}
      </div>
      {editing ? (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            edit.mutate();
          }}
        >
          <RichEditor initial={p.content} onChange={setDraft} placeholder="Texto do post" />
          <div className="flex items-center justify-end gap-2">
            <span
              className={cn(
                "mr-auto text-xs font-bold",
                letters > POST_MAX_CHARS ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {letters}/{POST_MAX_CHARS} letras
            </span>
            <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={edit.isPending || letters > POST_MAX_CHARS}>
              Salvar
            </Button>
          </div>
        </form>
      ) : (
        <>
          {p.content && <RichText value={p.content} />}
          {p.edited_at && <p className="text-xs text-muted-foreground">(editado)</p>}
        </>
      )}
      <PostImages
        images={[
          ...(p.post_images ?? []).sort((a, b) => a.position - b.position).map((i) => i.image_url),
          p.image_url,
        ].filter((path): path is string => typeof path === "string" && path.length > 0)}
      />
      {p.sticker && <PostedSticker sticker={p.sticker} />}
      {p.audio_url && <AudioMessage path={p.audio_url} seconds={p.audio_seconds ?? 1} label="áudio do post" />}
      {p.music_spotify_id ? (
        <SpotifyMusic track={{ id: p.music_spotify_id, title: p.music_title ?? "Música do Spotify" }} />
      ) : (
        song && <LazyMusic song={song} />
      )}
      {p.poll_options.length > 0 && <Poll postId={p.id} options={p.poll_options} />}
      <div className="border-t border-border pt-2">
        <Comments
          postId={p.id}
          count={p.post_comments[0]?.count ?? 0}
          actions={
            <>
              <button
                aria-pressed={liked}
                aria-label={liked ? "Descurtir" : "Curtir"}
                disabled={like.isPending}
                onClick={() => like.mutate()}
                className={cn(pill, liked ? "bg-accent text-primary" : "text-muted-foreground hover:bg-muted")}
              >
                <Heart className={cn("size-4", liked && "fill-primary")} />
                {p.post_likes.length}
              </button>
              <button
                aria-pressed={reposted}
                aria-label={reposted ? "Desfazer republicação" : "Republicar"}
                disabled={repost.isPending}
                onClick={() => repost.mutate()}
                className={cn(
                  pill,
                  reposted ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:bg-muted",
                )}
              >
                <Repeat2 className="size-4" />
                {reposters.length}
              </button>
              <button
                aria-pressed={isSaved}
                aria-label={isSaved ? "Tirar dos salvos" : "Salvar post"}
                disabled={save.isPending}
                onClick={() => save.mutate()}
                className={cn(pill, isSaved ? "bg-accent text-primary" : "text-muted-foreground hover:bg-muted")}
              >
                <Bookmark className={cn("size-4", isSaved && "fill-primary")} />
                {isSaved ? "Salva" : "Salvar"}
              </button>
            </>
          }
        />
      </div>
    </article>
  );
}

/** Carrossel simples de imagens de um post (até 10). */
function PostImages({ images }: { images: string[] }) {
  const [index, setIndex] = useState(0);
  // Images are private: the stored path has to be turned into a temporary signed link.
  const url = useSignedUrl(images[index]);
  if (images.length === 0) return null;
  // A single picture is not a carousel: no arrows, no dots.
  const only = images[0];
  if (images.length === 1 && only) return <StoredImage path={only} alt="Imagem do post" />;
  return (
    <div className="relative">
      <button
        type="button"
        disabled={index === 0}
        onClick={() => setIndex(index - 1)}
        className="absolute left-0 top-1/2 z-10 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white hover:bg-black/70 disabled:opacity-40"
        aria-label="Imagem anterior"
      >
        <ArrowLeft className="size-5" />
      </button>
      <button
        type="button"
        disabled={index === images.length - 1}
        onClick={() => setIndex(index + 1)}
        className="absolute right-0 top-1/2 z-10 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white hover:bg-black/70 disabled:opacity-40"
        aria-label="Próxima imagem"
      >
        <ArrowRight className="size-5" />
      </button>
      <div className="aspect-video overflow-hidden rounded-sm border border-border bg-black">
        {url ? (
          <img
            src={url}
            alt={`Imagem ${index + 1} de ${images.length}`}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="h-full w-full animate-pulse bg-muted" />
        )}
      </div>
      <div className="mt-2 flex justify-center gap-1">
        {images.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Imagem ${i + 1}`}
            onClick={() => setIndex(i)}
            className={cn("h-1.5 w-1.5 rounded-full transition-colors", index === i ? "bg-primary" : "bg-muted/60")}
          />
        ))}
      </div>
    </div>
  );
}

function Poll({ postId, options }: { postId: string; options: PostRow["poll_options"] }) {
  const { data: me } = useMe();
  const qc = useQueryClient();

  const vote = useMutation({
    mutationFn: async (v: { optionId: string; mine: string | undefined }) => {
      if (!me) return;
      // One vote per person: clicking another option moves the vote, clicking the same one removes it.
      if (v.mine) {
        const { error } = await supabase.from("poll_votes").delete().eq("post_id", postId).eq("user_id", me.id);
        if (error) throw error;
      }
      if (v.mine !== v.optionId) {
        const { error } = await supabase
          .from("poll_votes")
          .insert({ post_id: postId, user_id: me.id, option_id: v.optionId });
        if (error) throw error;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["posts"] }),
    onError: fail,
  });

  return (
    <PollBars
      options={options.map((o) => ({ id: o.id, label: o.label, position: o.position, votes: o.poll_votes }))}
      myId={me?.id}
      pending={vote.isPending}
      onVote={(optionId, mine) => vote.mutate({ optionId, mine })}
    />
  );
}

function Comments({ postId, count, actions }: { postId: string; count: number; actions: React.ReactNode }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [reply, setReply] = useState<{ rootId: string; name: string } | null>(null);
  const [replyText, setReplyText] = useState("");
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);

  const comments = useQuery({
    queryKey: ["comments", postId],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("post_comments")
        .select(
          "id, content, audio_url, audio_seconds, created_at, edited_at, author_id, reply_to, author:profiles!post_comments_author_id_fkey(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font)",
        )
        .eq("post_id", postId)
        .order("created_at")
        .limit(300);
      if (error) throw error;
      return data;
    },
  });

  // Likes load separately so comments remain readable if their counts fail to load.
  const likes = useQuery({
    queryKey: ["comment-likes", postId, comments.data?.length ?? 0],
    enabled: open && (comments.data?.length ?? 0) > 0,
    retry: false,
    queryFn: async () => {
      const ids = (comments.data ?? []).map((c) => c.id);
      const { data, error } = await supabase
        .from("post_comment_likes")
        .select("comment_id, user_id")
        .in("comment_id", ids);
      if (error) throw error;
      return data;
    },
  });
  const likesOf = (commentId: string) => (likes.data ?? []).filter((l) => l.comment_id === commentId);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["comments", postId] });
    qc.invalidateQueries({ queryKey: ["posts"] });
  };

  const add = useMutation({
    mutationFn: async (v: { content: string; replyTo: string | null }) => {
      const content = v.content.trim();
      if (!me || !content) return;
      const { error } = await supabase
        .from("post_comments")
        .insert({ post_id: postId, author_id: me.id, content, reply_to: v.replyTo });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      if (v.replyTo) {
        setReplyText("");
        setReply(null);
      } else {
        setText("");
      }
      refresh();
    },
    onError: fail,
  });

  const edit = useMutation({
    mutationFn: async () => {
      if (!editing || !editing.text.trim()) return;
      const { error } = await supabase
        .from("post_comments")
        .update({ content: editing.text.trim() })
        .eq("id", editing.id);
      if (error) throw error;
    },
    onSuccess: () => {
      setEditing(null);
      refresh();
    },
    onError: fail,
  });

  const addAudio = async (audio: { audio_url: string; audio_seconds: number }, replyTo: string | null) => {
    if (!me) throw new Error("Entre na sua conta para comentar.");
    const { error } = await supabase.from("post_comments").insert({
      post_id: postId, author_id: me.id, content: "", reply_to: replyTo, ...audio,
    });
    if (error) throw error;
    if (replyTo) { setReply(null); setReplyText(""); }
    refresh();
  };

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("post_comments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: fail,
  });

  const toggleLike = useMutation({
    mutationFn: async (v: { commentId: string; liked: boolean }) => {
      if (!me) return;
      const { error } = v.liked
        ? await supabase.from("post_comment_likes").delete().eq("comment_id", v.commentId).eq("user_id", me.id)
        : await supabase.from("post_comment_likes").insert({ comment_id: v.commentId, user_id: me.id });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comment-likes", postId] }),
    onError: fail,
  });

  const all = comments.data ?? [];
  const roots = all.filter((c) => !c.reply_to);
  const repliesOf = (id: string) => all.filter((c) => c.reply_to === id);

  type CommentRow = (typeof all)[number];

  const renderComment = (c: CommentRow, isReply: boolean) => {
    const commentLikes = likesOf(c.id);
    const liked = !!me && commentLikes.some((l) => l.user_id === me.id);
    // Replies stay one level deep: answering a reply attaches to the same thread.
    const rootId = c.reply_to ?? c.id;
    return (
      <div
        key={c.id}
        className={cn("rounded-sm p-3", isReply ? "border-l-2 border-l-primary/40 bg-muted/60 pl-4" : "bg-muted")}
      >
        <div className="flex items-start justify-between gap-2">
          <AuthorLine author={c.author} at={c.created_at} />
          <div className="flex gap-2">
            {me && c.author_id === me.id && !c.audio_url && (
              <button aria-label="Editar comentário" onClick={() => setEditing({ id: c.id, text: c.content })}>
                <Pencil className="size-4 text-muted-foreground hover:text-primary" />
              </button>
            )}
            {me && (c.author_id === me.id || canModerate(me.role)) && (
              <button aria-label="Excluir comentário" onClick={() => remove.mutate(c.id)}>
                <Trash2 className="size-4 text-muted-foreground hover:text-destructive" />
              </button>
            )}
          </div>
        </div>
        {editing?.id === c.id ? (
          <form
            className="mt-2 flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              edit.mutate();
            }}
          >
            <Input
              autoFocus
              aria-label="Editar comentário"
              className="min-w-40 flex-1 bg-card"
              value={editing.text}
              maxLength={1000}
              onChange={(e) => setEditing({ id: c.id, text: e.target.value })}
            />
            <Button type="submit" size="sm" disabled={edit.isPending || !editing.text.trim()}>
              Salvar
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
          </form>
        ) : (
          <p className="mt-2 whitespace-pre-wrap break-words text-sm">
            {c.content}
            {c.edited_at && <span className="text-xs text-muted-foreground"> (editado)</span>}
          </p>
        )}
        {c.audio_url && c.audio_seconds && <AudioMessage path={c.audio_url} seconds={c.audio_seconds} label="áudio do comentário" className="mt-2" />}
        <div className="mt-2 flex items-center gap-1">
          <LikeButton
            liked={liked}
            count={commentLikes.length}
            disabled={!me || likes.isPending || likes.isError || toggleLike.isPending}
            label="comentário"
            onToggle={() => toggleLike.mutate({ commentId: c.id, liked })}
          />
          {me && (
            <button
              type="button"
              aria-label="Responder comentário"
              onClick={() => {
                setReplyText("");
                setReply(reply?.rootId === rootId ? null : { rootId, name: c.author?.display_name ?? "Jogador" });
              }}
              className="flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold text-muted-foreground hover:bg-card hover:text-primary"
            >
              <Reply className="size-4" /> Responder
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {actions}
        <button onClick={() => setOpen((o) => !o)} className={cn(pill, "text-muted-foreground hover:bg-muted")}>
          <MessageSquare className="size-4" />
          {count} {count === 1 ? "comentário" : "comentários"}
        </button>
      </div>
      {open && (
        <div className="mt-3 space-y-3">
          {comments.isLoading && <Loading />}
          {comments.isError && <p className="text-sm text-destructive">Não foi possível carregar os comentários.</p>}
          {roots.map((c) => (
            <div key={c.id} className="space-y-2">
              {renderComment(c, false)}
              {repliesOf(c.id).map((r) => renderComment(r, true))}
              {reply?.rootId === c.id && (
                <form
                  className="space-y-2 pl-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    add.mutate({ content: replyText, replyTo: c.id });
                  }}
                >
                  <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                    <CornerDownRight className="size-3.5" /> Respondendo {reply.name}
                  </p>
                  <Input
                    autoFocus
                    aria-label="Resposta ao comentário"
                    value={replyText}
                    maxLength={1000}
                    onChange={(e) => setReplyText(e.target.value)}
                  />
                  {me && <CommentAudio key={reply.rootId} userId={me.id} disabled={add.isPending} onSave={(audio) => addAudio(audio, c.id)} />}
                  <div className="flex justify-end gap-2">
                    <Button type="button" size="sm" variant="ghost" onClick={() => setReply(null)}>
                      Cancelar
                    </Button>
                    <Button type="submit" size="sm" disabled={add.isPending || !replyText.trim()}>
                      Responder
                    </Button>
                  </div>
                </form>
              )}
            </div>
          ))}
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              add.mutate({ content: text, replyTo: null });
            }}
          >
            <Input
              className="min-w-0 flex-1"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Escreva um comentário…"
              maxLength={1000}
            />
            {me && <CommentAudio userId={me.id} disabled={add.isPending} onSave={(audio) => addAudio(audio, null)} />}
            <Button type="submit" disabled={add.isPending || !text.trim()}>
              Enviar
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
