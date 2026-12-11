CREATE TABLE public.voice_sessions (session_id uuid PRIMARY KEY, user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE, community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE, muted boolean NOT NULL DEFAULT false, last_seen timestamptz NOT NULL DEFAULT now());
REVOKE ALL ON public.voice_sessions FROM public, anon, authenticated;
GRANT ALL ON public.voice_sessions TO service_role;
ALTER TABLE public.voice_sessions ENABLE ROW LEVEL SECURITY;
CREATE INDEX voice_sessions_community_idx ON public.voice_sessions(community_id, last_seen);
CREATE TABLE public.voice_signals (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sender uuid NOT NULL REFERENCES public.voice_sessions(session_id) ON DELETE CASCADE, recipient uuid NOT NULL REFERENCES public.voice_sessions(session_id) ON DELETE CASCADE, payload jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), CHECK (octet_length(payload::text) <= 20000));
REVOKE ALL ON public.voice_signals FROM public, anon, authenticated;
GRANT ALL ON public.voice_signals TO service_role;
ALTER TABLE public.voice_signals ENABLE ROW LEVEL SECURITY;
CREATE INDEX voice_signals_recipient_idx ON public.voice_signals(recipient, created_at);
CREATE FUNCTION public.can_join_voice(_community uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$ SELECT public.is_approved() AND EXISTS (SELECT 1 FROM public.community_members WHERE community_id = _community AND user_id = auth.uid()) $$;
REVOKE ALL ON FUNCTION public.can_join_voice(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_join_voice(uuid) TO authenticated;
CREATE FUNCTION public.voice_join(_community uuid, _session uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ BEGIN
IF NOT public.can_join_voice(_community) THEN RAISE EXCEPTION 'Entre na comunidade para participar da chamada.'; END IF;
DELETE FROM public.voice_sessions WHERE user_id = auth.uid() AND last_seen < now() - interval '30 seconds';
IF EXISTS (SELECT 1 FROM public.voice_sessions WHERE user_id = auth.uid()) THEN RAISE EXCEPTION 'Você já está em uma chamada. Saia dela antes de entrar novamente.'; END IF;
INSERT INTO public.voice_sessions(session_id,user_id,community_id) VALUES (_session,auth.uid(),_community);
END $$;
CREATE FUNCTION public.voice_sync(_session uuid, _muted boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ DECLARE room uuid; incoming jsonb; peers jsonb; BEGIN
SELECT community_id INTO room FROM public.voice_sessions WHERE session_id = _session AND user_id = auth.uid();
IF room IS NULL OR NOT public.can_join_voice(room) THEN RAISE EXCEPTION 'Sua participação na chamada terminou.'; END IF;
UPDATE public.voice_sessions SET last_seen = now(), muted = _muted WHERE session_id = _session;
DELETE FROM public.voice_sessions WHERE community_id = room AND last_seen < now() - interval '30 seconds';
WITH taken AS (DELETE FROM public.voice_signals WHERE recipient = _session RETURNING id,sender,payload,created_at)
SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'sender',sender,'payload',payload) ORDER BY created_at),'[]'::jsonb) INTO incoming FROM taken;
SELECT coalesce(jsonb_agg(jsonb_build_object('session_id',session_id,'user_id',user_id,'muted',muted)),'[]'::jsonb) INTO peers FROM public.voice_sessions WHERE community_id = room;
RETURN jsonb_build_object('peers',peers,'signals',incoming);
END $$;
CREATE FUNCTION public.voice_send(_session uuid, _recipient uuid, _payload jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ DECLARE room uuid; BEGIN
SELECT community_id INTO room FROM public.voice_sessions WHERE session_id = _session AND user_id = auth.uid() AND last_seen > now() - interval '30 seconds';
IF room IS NULL OR NOT public.can_join_voice(room) OR NOT EXISTS (SELECT 1 FROM public.voice_sessions v JOIN public.community_members m ON m.community_id=v.community_id AND m.user_id=v.user_id JOIN public.profiles p ON p.id=v.user_id WHERE v.session_id = _recipient AND v.community_id = room AND v.last_seen > now() - interval '30 seconds' AND p.status='approved') THEN RAISE EXCEPTION 'Participante indisponível.'; END IF;
IF _payload->>'type' NOT IN ('offer','answer','candidate') OR _payload->>'type' IS NULL THEN RAISE EXCEPTION 'Sinal inválido.'; END IF;
INSERT INTO public.voice_signals(sender,recipient,payload) VALUES (_session,_recipient,_payload);
END $$;
CREATE FUNCTION public.voice_leave(_session uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$ DELETE FROM public.voice_sessions WHERE session_id = _session AND user_id = auth.uid() $$;
REVOKE ALL ON FUNCTION public.voice_join(uuid,uuid), public.voice_sync(uuid,boolean), public.voice_send(uuid,uuid,jsonb), public.voice_leave(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.voice_join(uuid,uuid), public.voice_sync(uuid,boolean), public.voice_send(uuid,uuid,jsonb), public.voice_leave(uuid) TO authenticated;