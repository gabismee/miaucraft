INSERT INTO public.content_saves (quiz_id, user_id, created_at)
SELECT quiz_id, user_id, created_at FROM public.quiz_favorites
ON CONFLICT (user_id, quiz_id) DO NOTHING;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.quiz_favorites f
    WHERE NOT EXISTS (
      SELECT 1 FROM public.content_saves s
      WHERE s.quiz_id = f.quiz_id AND s.user_id = f.user_id
    )
  ) THEN
    RAISE EXCEPTION 'Every legacy quiz favorite must become a private save';
  END IF;
END $$;

COMMENT ON TABLE public.quiz_favorites IS 'DEPRECATED: favorites migrated to owner-only content_saves; quiz UI uses Save exclusively. Legacy rows retained for recovery only.';
REVOKE ALL ON public.quiz_favorites FROM authenticated, anon, PUBLIC;