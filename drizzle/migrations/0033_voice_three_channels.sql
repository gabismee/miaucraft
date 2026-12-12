ALTER TABLE public.voice_sessions ADD COLUMN channel smallint NOT NULL DEFAULT 1 CHECK (channel BETWEEN 1 AND 3);

CREATE FUNCTION public.voice_join(_community uuid, _session uuid, _channel smallint) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ BEGIN
IF NOT public.can_join_voice(_community) THEN RAISE EXCEPTION 'Entre na comunidade para participar da chamada.'; END IF;
IF _channel IS NULL OR _channel NOT BETWEEN 1 AND 3 THEN RAISE EXCEPTION 'Essa call não existe.'; END IF;
DELETE FROM public.voice_sessions WHERE user_id = auth.uid() AND last_seen < now() - interval '30 seconds';
IF EXISTS (SELECT 1 FROM public.voice_sessions WHERE user_id = auth.uid()) THEN RAISE EXCEPTION 'Você já está em uma chamada. Saia dela antes de entrar novamente.'; END IF;
INSERT INTO public.voice_sessions(session_id,user_id,community_id,channel) VALUES (_session,auth.uid(),_community,_channel);
END $$;
REVOKE ALL ON FUNCTION public.voice_join(uuid,uuid,smallint) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.voice_join(uuid,uuid,smallint) TO authenticated;

CREATE OR REPLACE FUNCTION public.voice_sync(_session uuid, _muted boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ DECLARE room uuid; ch smallint; incoming jsonb; peers jsonb; BEGIN
SELECT community_id, channel INTO room, ch FROM public.voice_sessions WHERE session_id = _session AND user_id = auth.uid();
IF room IS NULL OR NOT public.can_join_voice(room) THEN RAISE EXCEPTION 'Sua participação na chamada terminou.'; END IF;
UPDATE public.voice_sessions SET last_seen = now(), muted = _muted WHERE session_id = _session;
DELETE FROM public.voice_sessions WHERE community_id = room AND last_seen < now() - interval '30 seconds';
WITH taken AS (DELETE FROM public.voice_signals WHERE recipient = _session RETURNING id,sender,payload,created_at)
SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'sender',sender,'payload',payload) ORDER BY created_at),'[]'::jsonb) INTO incoming FROM taken;
SELECT coalesce(jsonb_agg(jsonb_build_object('session_id',session_id,'user_id',user_id,'muted',muted)),'[]'::jsonb) INTO peers FROM public.voice_sessions WHERE community_id = room AND channel = ch;
RETURN jsonb_build_object('peers',peers,'signals',incoming);
END $$;

CREATE OR REPLACE FUNCTION public.voice_send(_session uuid, _recipient uuid, _payload jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ DECLARE room uuid; ch smallint; BEGIN
SELECT community_id, channel INTO room, ch FROM public.voice_sessions WHERE session_id = _session AND user_id = auth.uid() AND last_seen > now() - interval '30 seconds';
IF room IS NULL OR NOT public.can_join_voice(room) OR NOT EXISTS (SELECT 1 FROM public.voice_sessions v JOIN public.community_members m ON m.community_id=v.community_id AND m.user_id=v.user_id JOIN public.profiles p ON p.id=v.user_id WHERE v.session_id = _recipient AND v.community_id = room AND v.channel = ch AND v.last_seen > now() - interval '30 seconds' AND p.status='approved') THEN RAISE EXCEPTION 'Participante indisponível.'; END IF;
IF _payload->>'type' NOT IN ('offer','answer','candidate') OR _payload->>'type' IS NULL THEN RAISE EXCEPTION 'Sinal inválido.'; END IF;
INSERT INTO public.voice_signals(sender,recipient,payload) VALUES (_session,_recipient,_payload);
END $$;

CREATE FUNCTION public.voice_overview(_community uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$ BEGIN
IF NOT public.can_join_voice(_community) THEN RETURN '[]'::jsonb; END IF;
RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('channel',channel,'user_id',user_id,'muted',muted) ORDER BY channel, user_id),'[]'::jsonb) FROM public.voice_sessions WHERE community_id = _community AND last_seen > now() - interval '30 seconds');
END $$;
REVOKE ALL ON FUNCTION public.voice_overview(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.voice_overview(uuid) TO authenticated;