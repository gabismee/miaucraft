CREATE OR REPLACE FUNCTION public.can_access_support(_ticket uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$ SELECT public.is_approved() AND EXISTS (SELECT 1 FROM public.support_tickets t WHERE t.id = _ticket AND (t.author_id = auth.uid() OR public.is_staff())); $$;
REVOKE ALL ON FUNCTION public.can_access_support(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_support(uuid) TO authenticated;
ALTER POLICY support_select ON public.support_tickets USING ((SELECT public.is_approved()) AND (author_id = (SELECT auth.uid()) OR (SELECT public.is_admin())));
ALTER POLICY support_messages_read ON public.support_messages USING ((SELECT public.is_approved()) AND EXISTS (SELECT 1 FROM public.support_tickets t WHERE t.id = ticket_id AND (t.author_id = (SELECT auth.uid()) OR (SELECT public.is_admin()))));
ALTER POLICY support_messages_send ON public.support_messages WITH CHECK ((SELECT public.is_approved()) AND author_id = (SELECT auth.uid()) AND public.can_access_support(ticket_id));
CREATE FUNCTION public.get_support_tickets(_mine boolean DEFAULT false) RETURNS TABLE (id uuid, kind text, title text, description text, status text, staff_response text, attachment_url text, attachment_name text, created_at timestamptz, author_name text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT t.id, t.kind, t.title, t.description, t.status, t.staff_response,
 CASE WHEN public.is_admin() OR t.author_id = auth.uid() THEN t.attachment_url ELSE NULL END,
 CASE WHEN public.is_admin() OR t.author_id = auth.uid() THEN t.attachment_name ELSE '' END,
 t.created_at, CASE WHEN public.is_admin() THEN p.display_name ELSE NULL END
 FROM public.support_tickets t LEFT JOIN public.profiles p ON p.id = t.author_id
 WHERE public.is_approved() AND ((_mine AND t.author_id = auth.uid()) OR (NOT _mine AND public.is_staff()))
 ORDER BY t.created_at DESC, t.id DESC LIMIT 200;
$$;
CREATE FUNCTION public.get_support_messages(_ticket uuid) RETURNS TABLE (id uuid, content text, staff boolean, created_at timestamptz, is_own boolean, author_name text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT q.id, q.content, q.staff, q.created_at, q.author_id = auth.uid(), CASE WHEN public.is_admin() THEN p.display_name ELSE NULL END
 FROM (SELECT m.* FROM public.support_messages m WHERE m.ticket_id = _ticket AND public.can_access_support(_ticket) ORDER BY m.created_at DESC, m.id DESC LIMIT 200) q
 LEFT JOIN public.profiles p ON p.id = q.author_id ORDER BY q.created_at ASC, q.id ASC;
$$;
CREATE FUNCTION public.manage_support_ticket(_ticket uuid, _status text DEFAULT NULL, _delete boolean DEFAULT false) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF NOT public.is_approved() OR NOT public.is_staff() THEN RAISE EXCEPTION 'Você não pode gerenciar este pedido.'; END IF;
 IF _delete THEN DELETE FROM public.support_tickets WHERE id = _ticket;
 ELSE
  IF _status IS NULL OR _status NOT IN ('aberto', 'em_andamento', 'resolvido') THEN RAISE EXCEPTION 'Situação inválida.'; END IF;
  UPDATE public.support_tickets SET status = _status WHERE id = _ticket;
 END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.get_support_tickets(boolean), public.get_support_messages(uuid), public.manage_support_ticket(uuid,text,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_support_tickets(boolean), public.get_support_messages(uuid), public.manage_support_ticket(uuid,text,boolean) TO authenticated;