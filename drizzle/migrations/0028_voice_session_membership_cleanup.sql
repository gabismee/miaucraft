CREATE INDEX voice_signals_sender_idx ON public.voice_signals(sender);
CREATE FUNCTION public.clean_voice_membership() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ BEGIN
IF TG_TABLE_NAME = 'community_members' THEN DELETE FROM public.voice_sessions WHERE user_id = OLD.user_id AND community_id = OLD.community_id;
ELSIF NEW.status <> 'approved' THEN DELETE FROM public.voice_sessions WHERE user_id = NEW.id;
END IF;
RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.clean_voice_membership() FROM public,anon,authenticated;
CREATE TRIGGER voice_membership_removed AFTER DELETE ON public.community_members FOR EACH ROW EXECUTE FUNCTION public.clean_voice_membership();
CREATE TRIGGER voice_approval_removed AFTER UPDATE OF status ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.clean_voice_membership();