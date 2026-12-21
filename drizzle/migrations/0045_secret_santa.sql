CREATE TABLE public.secret_santa_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  closes_at timestamptz NOT NULL,
  drawn_at timestamptz
);
REVOKE ALL ON public.secret_santa_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.secret_santa_settings TO authenticated;
GRANT ALL ON public.secret_santa_settings TO service_role;
ALTER TABLE public.secret_santa_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY secret_santa_settings_read ON public.secret_santa_settings FOR SELECT TO authenticated USING ((SELECT public.is_approved()));
-- 23/12/2026 23:59 in Brasília (UTC-3); sign-ups stay open through that minute.
INSERT INTO public.secret_santa_settings (id, closes_at) VALUES (true, '2026-12-24 02:59:59+00');

CREATE TABLE public.secret_santa_participants (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.secret_santa_participants FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.secret_santa_participants TO authenticated;
GRANT ALL ON public.secret_santa_participants TO service_role;
ALTER TABLE public.secret_santa_participants ENABLE ROW LEVEL SECURITY;
CREATE POLICY secret_santa_participants_read ON public.secret_santa_participants FOR SELECT TO authenticated USING ((SELECT public.is_approved()));
CREATE POLICY secret_santa_participants_join ON public.secret_santa_participants FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_approved()) AND user_id = (SELECT auth.uid()));
CREATE POLICY secret_santa_participants_leave ON public.secret_santa_participants FOR DELETE TO authenticated USING ((SELECT public.is_approved()) AND user_id = (SELECT auth.uid()));

-- The list only changes while sign-ups are open and nothing was drawn. The shared lock
-- on the settings row makes a join/leave wait for a draw running at the same moment.
CREATE FUNCTION public.secret_santa_guard_list() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE s public.secret_santa_settings;
BEGIN
  IF auth.uid() IS NULL THEN RETURN COALESCE(NEW, OLD); END IF; -- account removal by the system
  SELECT * INTO s FROM public.secret_santa_settings WHERE id FOR SHARE;
  IF s.drawn_at IS NOT NULL THEN RAISE EXCEPTION 'O sorteio já foi feito; a lista não muda mais.'; END IF;
  IF now() > s.closes_at THEN RAISE EXCEPTION 'As inscrições do Amigo Secreto já encerraram.'; END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;
REVOKE ALL ON FUNCTION public.secret_santa_guard_list() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER secret_santa_guard_list BEFORE INSERT OR UPDATE OR DELETE ON public.secret_santa_participants
  FOR EACH ROW EXECUTE FUNCTION public.secret_santa_guard_list();

CREATE TABLE public.secret_santa_draws (
  giver_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (giver_id <> receiver_id)
);
REVOKE ALL ON public.secret_santa_draws FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.secret_santa_draws TO authenticated;
GRANT ALL ON public.secret_santa_draws TO service_role;
ALTER TABLE public.secret_santa_draws ENABLE ROW LEVEL SECURITY;
-- Each person reads only their own row; no role, ADM included, reads the others.
CREATE POLICY secret_santa_draws_own ON public.secret_santa_draws FOR SELECT TO authenticated USING ((SELECT public.is_approved()) AND giver_id = (SELECT auth.uid()));

CREATE FUNCTION public.secret_santa_draw() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE s public.secret_santa_settings; n integer;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Só um ADM pode fazer o sorteio.'; END IF;
  SELECT * INTO s FROM public.secret_santa_settings WHERE id FOR UPDATE;
  IF s.drawn_at IS NOT NULL THEN RAISE EXCEPTION 'O sorteio já foi feito.'; END IF;
  IF now() <= s.closes_at THEN RAISE EXCEPTION 'O sorteio só pode ser feito depois que as inscrições encerrarem.'; END IF;
  SELECT count(*) INTO n FROM public.secret_santa_participants;
  IF n < 2 THEN RAISE EXCEPTION 'É preciso ter pelo menos 2 participantes para sortear.'; END IF;
  -- Shuffle, then a circle: each person gives to the next, the last gives to the first.
  WITH shuffled AS MATERIALIZED (
    SELECT p.user_id, row_number() OVER (ORDER BY gen_random_uuid()) AS rn FROM public.secret_santa_participants p
  )
  INSERT INTO public.secret_santa_draws (giver_id, receiver_id)
  SELECT a.user_id, b.user_id FROM shuffled a JOIN shuffled b ON b.rn = (a.rn % n) + 1;
  UPDATE public.secret_santa_settings SET drawn_at = now() WHERE id;
END;
$$;
REVOKE ALL ON FUNCTION public.secret_santa_draw() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.secret_santa_draw() TO authenticated;