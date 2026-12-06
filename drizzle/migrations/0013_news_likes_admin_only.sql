CREATE TABLE public.announcement_likes (
  announcement_id uuid NOT NULL REFERENCES public.announcements(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (announcement_id, user_id)
);
GRANT SELECT, INSERT, DELETE ON public.announcement_likes TO authenticated;
GRANT ALL ON public.announcement_likes TO service_role;
ALTER TABLE public.announcement_likes ENABLE ROW LEVEL SECURITY;
CREATE INDEX announcement_likes_user_id_idx ON public.announcement_likes (user_id);
CREATE POLICY announcement_likes_select ON public.announcement_likes FOR SELECT TO authenticated
  USING ((SELECT public.is_approved()));
CREATE POLICY announcement_likes_insert ON public.announcement_likes FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_approved()) AND user_id = (SELECT auth.uid()));
CREATE POLICY announcement_likes_delete ON public.announcement_likes FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE TABLE public.event_likes (
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, user_id)
);
GRANT SELECT, INSERT, DELETE ON public.event_likes TO authenticated;
GRANT ALL ON public.event_likes TO service_role;
ALTER TABLE public.event_likes ENABLE ROW LEVEL SECURITY;
CREATE INDEX event_likes_user_id_idx ON public.event_likes (user_id);
CREATE POLICY event_likes_select ON public.event_likes FOR SELECT TO authenticated
  USING ((SELECT public.is_approved()));
CREATE POLICY event_likes_insert ON public.event_likes FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_approved()) AND user_id = (SELECT auth.uid()));
CREATE POLICY event_likes_delete ON public.event_likes FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- Announcements: only site admins publish, edit and delete (moderators no longer do).
ALTER POLICY announcements_insert ON public.announcements
  WITH CHECK ((SELECT public.is_admin()) AND author_id = (SELECT auth.uid()));
ALTER POLICY announcements_update ON public.announcements
  USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));
ALTER POLICY announcements_delete ON public.announcements
  USING ((SELECT public.is_admin()));

-- Events: admins can now edit what they published.
GRANT UPDATE ON public.events TO authenticated;
CREATE POLICY events_update ON public.events FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));