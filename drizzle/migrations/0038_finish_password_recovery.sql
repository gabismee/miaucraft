create index password_recoveries_login_status on public.password_recoveries(login_name,status);
create or replace function public.finish_password_recovery(_id uuid,_success boolean) returns void language plpgsql security definer set search_path=public as $$
declare r public.password_recoveries; actor text;
begin
 select * into r from public.password_recoveries where id=_id for update;
 if r.id is null or r.status <> 'processing' then raise exception 'Pedido indisponível.'; end if;
 if _success then
  update public.password_recoveries set status='completed',code_hash=null where id=_id;
  update public.password_recoveries set status='rejected',code_hash=null where user_id=r.user_id and id<>_id and status in ('pending','approved');
  select display_name into actor from public.profiles where id=r.decided_by;
  insert into public.admin_log(actor_id,actor_name,action,target) values(r.decided_by,coalesce(actor,''),'recovery_completed',r.login_name);
 else
  update public.password_recoveries set status='approved' where id=_id;
 end if;
end $$;
revoke all on function public.finish_password_recovery(uuid,boolean) from public,anon,authenticated;
grant execute on function public.finish_password_recovery(uuid,boolean) to service_role;