ALTER TABLE public.secret_santa_draws ADD COLUMN revealed_at timestamptz;
COMMENT ON COLUMN public.secret_santa_draws.revealed_at IS 'When this participant revealed their own Secret Santa result; NULL keeps it hidden from them.';

ALTER POLICY secret_santa_draws_own ON public.secret_santa_draws
USING ((SELECT public.is_approved()) AND giver_id = (SELECT auth.uid()) AND revealed_at IS NOT NULL);

CREATE OR REPLACE FUNCTION public.secret_santa_draw() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE s public.secret_santa_settings; n integer;
BEGIN
  IF NOT public.is_approved() THEN RAISE EXCEPTION 'Só um membro aprovado pode fazer o sorteio.'; END IF;
  SELECT * INTO s FROM public.secret_santa_settings WHERE id FOR UPDATE;
  IF now() <= s.closes_at THEN RAISE EXCEPTION 'O sorteio só pode ser feito depois que as inscrições encerrarem.'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.secret_santa_participants WHERE user_id = auth.uid()
  ) THEN RAISE EXCEPTION 'Só quem está participando pode fazer o sorteio.'; END IF;
  IF EXISTS (
    SELECT 1 FROM public.secret_santa_draws WHERE giver_id = auth.uid() AND revealed_at IS NOT NULL
  ) THEN RAISE EXCEPTION 'Você já sorteou seu amigo secreto.'; END IF;

  IF s.drawn_at IS NULL THEN
    SELECT count(*) INTO n FROM public.secret_santa_participants;
    IF n < 2 THEN RAISE EXCEPTION 'É preciso ter pelo menos 2 participantes para sortear.'; END IF;
    -- One hidden circle guarantees no self-assignments and no duplicate receivers.
    WITH shuffled AS MATERIALIZED (
      SELECT p.user_id, row_number() OVER (ORDER BY gen_random_uuid()) AS rn FROM public.secret_santa_participants p
    )
    INSERT INTO public.secret_santa_draws (giver_id, receiver_id)
    SELECT a.user_id, b.user_id FROM shuffled a JOIN shuffled b ON b.rn = (a.rn % n) + 1;
    UPDATE public.secret_santa_settings SET drawn_at = now() WHERE id;
  END IF;

  UPDATE public.secret_santa_draws SET revealed_at = now()
  WHERE giver_id = auth.uid() AND revealed_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Seu sorteio não está disponível.'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.secret_santa_draw() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.secret_santa_draw() TO authenticated;