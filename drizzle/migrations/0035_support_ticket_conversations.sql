CREATE TABLE public.support_messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
 author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 content text NOT NULL CHECK (char_length(btrim(content)) BETWEEN 1 AND 2000),
 staff boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.support_messages FROM anon, authenticated;
GRANT SELECT ON public.support_messages TO authenticated;
GRANT INSERT (ticket_id, author_id, content) ON public.support_messages TO authenticated;
GRANT ALL ON public.support_messages TO service_role;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;
CREATE INDEX support_messages_ticket_created_idx ON public.support_messages(ticket_id, created_at, id);
CREATE INDEX support_messages_author_idx ON public.support_messages(author_id);
CREATE POLICY support_messages_read ON public.support_messages FOR SELECT TO authenticated
 USING ((SELECT public.is_approved()) AND EXISTS (SELECT 1 FROM public.support_tickets t WHERE t.id = ticket_id AND (t.author_id = (SELECT auth.uid()) OR (SELECT public.is_staff()))));
CREATE POLICY support_messages_send ON public.support_messages FOR INSERT TO authenticated
 WITH CHECK ((SELECT public.is_approved()) AND author_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.support_tickets t WHERE t.id = ticket_id AND t.status IN ('aberto', 'em_andamento') AND (t.author_id = (SELECT auth.uid()) OR (SELECT public.is_staff()))));
CREATE FUNCTION public.support_message_check() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE t public.support_tickets%ROWTYPE;
BEGIN
 SELECT * INTO t FROM public.support_tickets WHERE id = NEW.ticket_id FOR UPDATE;
 IF NOT FOUND OR NOT public.is_approved() OR NEW.author_id IS DISTINCT FROM auth.uid() OR (t.author_id IS DISTINCT FROM auth.uid() AND NOT public.is_staff()) THEN
  RAISE EXCEPTION 'Você não pode responder a este pedido.';
 END IF;
 IF t.status NOT IN ('aberto', 'em_andamento') THEN RAISE EXCEPTION 'Este pedido foi resolvido. A equipe precisa reabri-lo para continuar.'; END IF;
 NEW.staff := public.is_staff();
 NEW.created_at := now();
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.support_message_check() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER support_message_check BEFORE INSERT ON public.support_messages FOR EACH ROW EXECUTE FUNCTION public.support_message_check();