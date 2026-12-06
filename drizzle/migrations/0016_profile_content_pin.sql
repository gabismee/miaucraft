CREATE TABLE public.profile_pins (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
 post_id uuid REFERENCES public.posts(id) ON DELETE CASCADE,
 wiki_id uuid REFERENCES public.wiki_entries(id) ON DELETE CASCADE,
 CONSTRAINT profile_pin_one_content CHECK (num_nonnulls(post_id, wiki_id) = 1)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profile_pins TO authenticated;
GRANT ALL ON public.profile_pins TO service_role;
ALTER TABLE public.profile_pins ENABLE ROW LEVEL SECURITY;
CREATE POLICY profile_pins_select ON public.profile_pins FOR SELECT TO authenticated USING ((SELECT public.is_approved()));
CREATE POLICY profile_pins_insert ON public.profile_pins FOR INSERT TO authenticated WITH CHECK (
 (SELECT public.is_approved()) AND user_id = (SELECT auth.uid()) AND (
 EXISTS (SELECT 1 FROM public.posts p WHERE p.id = post_id AND p.author_id = (SELECT auth.uid()) AND p.repost_of IS NULL)
 OR EXISTS (SELECT 1 FROM public.wiki_entries w WHERE w.id = wiki_id AND w.author_id = (SELECT auth.uid()))
 ));
CREATE POLICY profile_pins_update ON public.profile_pins FOR UPDATE TO authenticated USING ((SELECT public.is_approved()) AND user_id = (SELECT auth.uid())) WITH CHECK (
 (SELECT public.is_approved()) AND user_id = (SELECT auth.uid()) AND (
 EXISTS (SELECT 1 FROM public.posts p WHERE p.id = post_id AND p.author_id = (SELECT auth.uid()) AND p.repost_of IS NULL)
 OR EXISTS (SELECT 1 FROM public.wiki_entries w WHERE w.id = wiki_id AND w.author_id = (SELECT auth.uid()))
 ));
CREATE POLICY profile_pins_delete ON public.profile_pins FOR DELETE TO authenticated USING ((SELECT public.is_approved()) AND user_id = (SELECT auth.uid()));
CREATE INDEX profile_pins_post_idx ON public.profile_pins(post_id) WHERE post_id IS NOT NULL;
CREATE INDEX profile_pins_wiki_idx ON public.profile_pins(wiki_id) WHERE wiki_id IS NOT NULL;