ALTER TABLE public.community_reads ADD COLUMN muted boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.unread_counts()
 RETURNS TABLE(community_id uuid, unread bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select m.community_id, count(*)::bigint
  from public.messages m
  join public.community_members cm on cm.community_id = m.community_id and cm.user_id = auth.uid()
  left join public.community_reads r on r.community_id = m.community_id and r.user_id = auth.uid()
  where m.author_id <> auth.uid()
    and m.deleted = false
    and coalesce(r.muted, false) = false
    and m.created_at > coalesce(r.last_read_at, 'epoch'::timestamptz)
    and m.author_id not in (select b.blocked_id from public.user_blocks b where b.blocker_id = auth.uid())
  group by m.community_id
$function$;