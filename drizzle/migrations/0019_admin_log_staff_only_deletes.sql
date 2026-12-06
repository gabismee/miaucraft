create or replace function public.log_content_delete() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  j jsonb := to_jsonb(old);
  owner uuid := coalesce(j->>'author_id', j->>'created_by')::uuid;
begin
  if pg_trigger_depth() > 1 or auth.uid() is null or owner is not distinct from auth.uid() or not public.is_staff() then return old; end if;
  perform public.write_admin_log('delete_' || tg_argv[0],
    (select display_name from public.profiles where id = owner),
    coalesce(j->>'title', j->>'name', j->>'content', j->>'body', j->>'caption', ''));
  return old;
end $$;