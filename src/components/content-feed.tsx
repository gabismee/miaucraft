import { useQuery } from "@tanstack/react-query";
import { RepostLine } from "@/components/content-actions";
import type { FeedExtra } from "@/components/post-list";
import { QuizCard, quizMatches, useQuizzes } from "@/components/quiz-list";
import { useWikiEntries, WikiFeedCard, wikiMatches } from "@/components/wiki";
import { supabase } from "@/integrations/supabase/client";

/** Who republished which quiz or wiki, newest first. */
function useContentReposts() {
  return useQuery({
    queryKey: ["content-reposts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("content_reposts")
        .select("id, user_id, quiz_id, wiki_id, created_at, user:profiles(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font)")
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      return data;
    },
  });
}

/**
 * Quizzes and wikis to show among the publications, by date.
 * - everyone: every quiz and wiki, plus the ones somebody republished;
 * - `authorId`: that member's quizzes and what they republished (their wikis have their own profile tab);
 * - `saved`: only what the signed-in member saved.
 */
export function useContentExtras({ term = "", authorId, saved = false }: { term?: string; authorId?: string; saved?: boolean }): FeedExtra[] {
  const quizzes = useQuizzes();
  const wikis = useWikiEntries();
  const reposts = useContentReposts();
  const quizList = (quizzes.data ?? []).filter((q) => quizMatches(q, term));
  const wikiList = (wikis.data ?? []).filter((e) => wikiMatches(e, term));

  if (saved) {
    return [
      ...quizList.filter((q) => q.content_saves.length > 0).map((q) => ({ key: `quiz-${q.id}`, at: q.created_at, node: <QuizCard quiz={q} /> })),
      ...wikiList.filter((e) => e.content_saves.length > 0).map((e) => ({ key: `wiki-${e.id}`, at: e.created_at, node: <WikiFeedCard entry={e} /> })),
    ];
  }

  const originals: FeedExtra[] = [
    ...quizList.filter((q) => !authorId || q.author_id === authorId).map((q) => ({ key: `quiz-${q.id}`, at: q.created_at, node: <QuizCard quiz={q} /> })),
    ...(authorId ? [] : wikiList.map((e) => ({ key: `wiki-${e.id}`, at: e.created_at, node: <WikiFeedCard entry={e} /> }))),
  ];
  const shared: FeedExtra[] = (reposts.data ?? [])
    .filter((r) => !authorId || r.user_id === authorId)
    .flatMap((r) => {
      const quiz = r.quiz_id ? quizList.find((q) => q.id === r.quiz_id) : undefined;
      const wiki = r.wiki_id ? wikiList.find((e) => e.id === r.wiki_id) : undefined;
      if (!quiz && !wiki) return [];
      return [
        {
          key: `repost-${r.id}`,
          at: r.created_at,
          node: (
            <div className="space-y-1.5">
              <RepostLine author={r.user} at={r.created_at} />
              {quiz ? <QuizCard quiz={quiz} /> : wiki ? <WikiFeedCard entry={wiki} /> : null}
            </div>
          ),
        },
      ];
    });
  return [...originals, ...shared];
}
