alter policy recovery_admin_read on public.password_recoveries using ((select public.is_admin()) and (select public.is_approved()));
create or replace function public.decide_password_recovery(_id uuid,_hash text default null) returns void language plpgsql security definer set search_path=public as $$
declare r public.password_recoveries; actor text;
begin
 if not public.is_admin() or not public.is_approved() then raise exception 'Apenas ADMs podem decidir.'; end if;
 select * into r from public.password_recoveries where id=_id;
 if r.id is null then raise exception 'Pedido indisponível.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(r.user_id::text,0));
 select * into r from public.password_recoveries where id=_id for update;
 if r.status not in ('pending','approved') then raise exception 'Pedido indisponível.'; end if;
 if exists(select 1 from public.password_recoveries where user_id=r.user_id and status='processing') then raise exception 'Já há uma troca em andamento.'; end if;
 if not exists(select 1 from public.profiles where id=r.user_id and status='approved') then raise exception 'Conta indisponível.'; end if;
 if _hash is not null and _hash !~ '^[a-f0-9]{64}$' then raise exception 'Código inválido.'; end if;
 if _hash is not null then
  update public.password_recoveries set status='rejected',code_hash=null where user_id=r.user_id and id<>_id and status='approved';
 end if;
 update public.password_recoveries set status=case when _hash is null then 'rejected' else 'approved' end,code_hash=_hash,expires_at=case when _hash is null then null else now()+interval '1 hour' end,decided_by=auth.uid() where id=_id;
 select display_name into actor from public.profiles where id=auth.uid();
 insert into public.admin_log(actor_id,actor_name,action,target) values(auth.uid(),coalesce(actor,''),case when _hash is null then 'recovery_rejected' else 'recovery_approved' end,r.login_name);
end $$;
create or replace function public.claim_password_recovery(_login text,_hash text) returns uuid language plpgsql security definer set search_path=public as $$
declare r public.password_recoveries;
begin
 select * into r from public.password_recoveries where login_name=_login and status='approved' and code_hash=_hash and expires_at>now() order by created_at desc limit 1;
 if r.id is null then return null; end if;
 perform pg_advisory_xact_lock(hashtextextended(r.user_id::text,0));
 select * into r from public.password_recoveries where id=r.id and status='approved' and code_hash=_hash and expires_at>now() for update;
 if r.id is null or not exists(select 1 from public.profiles where id=r.user_id and status='approved') then return null; end if;
 if exists(select 1 from public.password_recoveries where user_id=r.user_id and status='processing') then return null; end if;
 update public.password_recoveries set status='processing' where id=r.id;
 return r.id;
end $$;