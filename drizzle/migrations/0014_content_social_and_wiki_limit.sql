CREATE TABLE public.content_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id uuid REFERENCES public.quizzes(id) ON DELETE CASCADE,
  wiki_id uuid REFERENCES public.wiki_entries(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(btrim(content)) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  edited_at timestamptz,
  CHECK (num_nonnulls(quiz_id, wiki_id) = 1)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.content_comments TO authenticated;
GRANT ALL ON public.content_comments TO service_role;
ALTER TABLE public.content_comments ENABLE ROW LEVEL SECURITY;
CREATE INDEX content_comments_quiz_idx ON public.content_comments (quiz_id);
CREATE INDEX content_comments_wiki_idx ON public.content_comments (wiki_id);
CREATE INDEX content_comments_author_idx ON public.content_comments (author_id);
CREATE POLICY content_comments_select ON public.content_comments FOR SELECT TO authenticated
  USING ((SELECT public.is_approved()));
CREATE POLICY content_comments_insert ON public.content_comments FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_approved()) AND author_id = (SELECT auth.uid()));
CREATE POLICY content_comments_update ON public.content_comments FOR UPDATE TO authenticated
  USING ((SELECT public.is_approved()) AND author_id = (SELECT auth.uid()))
  WITH CHECK (author_id = (SELECT auth.uid()));
CREATE POLICY content_comments_delete ON public.content_comments FOR DELETE TO authenticated
  USING (((SELECT public.is_approved()) AND author_id = (SELECT auth.uid())) OR (SELECT public.is_staff()));

-- An edit only changes the text: the comment stays where it was written, by who wrote it.
CREATE FUNCTION public.content_comments_mark_edited() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.quiz_id := OLD.quiz_id;
  NEW.wiki_id := OLD.wiki_id;
  NEW.author_id := OLD.author_id;
  NEW.created_at := OLD.created_at;
  IF NEW.content IS DISTINCT FROM OLD.content THEN NEW.edited_at := now(); ELSE NEW.edited_at := OLD.edited_at; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER content_comments_mark_edited BEFORE UPDATE ON public.content_comments
  FOR EACH ROW EXECUTE FUNCTION public.content_comments_mark_edited();

CREATE TABLE public.content_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id uuid REFERENCES public.quizzes(id) ON DELETE CASCADE,
  wiki_id uuid REFERENCES public.wiki_entries(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(quiz_id, wiki_id) = 1),
  UNIQUE (user_id, quiz_id),
  UNIQUE (user_id, wiki_id)
);
GRANT SELECT, INSERT, DELETE ON public.content_likes TO authenticated;
GRANT ALL ON public.content_likes TO service_role;
ALTER TABLE public.content_likes ENABLE ROW LEVEL SECURITY;
CREATE INDEX content_likes_quiz_idx ON public.content_likes (quiz_id);
CREATE INDEX content_likes_wiki_idx ON public.content_likes (wiki_id);
CREATE POLICY content_likes_select ON public.content_likes FOR SELECT TO authenticated
  USING ((SELECT public.is_approved()));
CREATE POLICY content_likes_insert ON public.content_likes FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_approved()) AND user_id = (SELECT auth.uid()));
CREATE POLICY content_likes_delete ON public.content_likes FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE TABLE public.content_reposts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id uuid REFERENCES public.quizzes(id) ON DELETE CASCADE,
  wiki_id uuid REFERENCES public.wiki_entries(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(quiz_id, wiki_id) = 1),
  UNIQUE (user_id, quiz_id),
  UNIQUE (user_id, wiki_id)
);
GRANT SELECT, INSERT, DELETE ON public.content_reposts TO authenticated;
GRANT ALL ON public.content_reposts TO service_role;
ALTER TABLE public.content_reposts ENABLE ROW LEVEL SECURITY;
CREATE INDEX content_reposts_quiz_idx ON public.content_reposts (quiz_id);
CREATE INDEX content_reposts_wiki_idx ON public.content_reposts (wiki_id);
CREATE POLICY content_reposts_select ON public.content_reposts FOR SELECT TO authenticated
  USING ((SELECT public.is_approved()));
CREATE POLICY content_reposts_insert ON public.content_reposts FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_approved()) AND user_id = (SELECT auth.uid()));
CREATE POLICY content_reposts_delete ON public.content_reposts FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- Saves are private: only the owner ever reads them.
CREATE TABLE public.content_saves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id uuid REFERENCES public.quizzes(id) ON DELETE CASCADE,
  wiki_id uuid REFERENCES public.wiki_entries(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(quiz_id, wiki_id) = 1),
  UNIQUE (user_id, quiz_id),
  UNIQUE (user_id, wiki_id)
);
GRANT SELECT, INSERT, DELETE ON public.content_saves TO authenticated;
GRANT ALL ON public.content_saves TO service_role;
ALTER TABLE public.content_saves ENABLE ROW LEVEL SECURITY;
CREATE INDEX content_saves_quiz_idx ON public.content_saves (quiz_id);
CREATE INDEX content_saves_wiki_idx ON public.content_saves (wiki_id);
CREATE POLICY content_saves_select ON public.content_saves FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY content_saves_insert ON public.content_saves FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_approved()) AND user_id = (SELECT auth.uid()));
CREATE POLICY content_saves_delete ON public.content_saves FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- Wiki text now carries formatting tags and may be much longer.
ALTER TABLE public.wiki_entries DROP CONSTRAINT wiki_entries_body_check;
ALTER TABLE public.wiki_entries ADD CONSTRAINT wiki_entries_body_check CHECK (char_length(body) <= 200000);