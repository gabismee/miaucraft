create table public.password_recoveries (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
 login_name text not null, details text not null check (char_length(details) between 10 and 500),
 status text not null default 'pending' check (status in ('pending','approved','rejected','processing','completed')),
 code_hash text, expires_at timestamptz, decided_by uuid references public.profiles(id) on delete set null,
 created_at timestamptz not null default now()
);
revoke all on public.password_recoveries from public, anon, authenticated;
grant select (id,user_id,login_name,details,status,expires_at,created_at) on public.password_recoveries to authenticated;
grant all on public.password_recoveries to service_role;
alter table public.password_recoveries enable row level security;
create policy recovery_admin_read on public.password_recoveries for select to authenticated using ((select public.is_admin()));
create index password_recoveries_user_created on public.password_recoveries(user_id,created_at desc);
create index password_recoveries_decided_by on public.password_recoveries(decided_by);
create index password_recoveries_created on public.password_recoveries(created_at desc);
create or replace function public.request_password_recovery(_login text,_details text) returns void language plpgsql security definer set search_path=public as $$
declare target uuid;
begin
 if _login !~ '^[a-z0-9_.]{3,24}$' or char_length(trim(_details)) not between 10 and 500 then raise exception 'Confira o nick e a descrição.'; end if;
 perform pg_advisory_xact_lock(918346);
 if (select count(*) from public.password_recoveries where created_at > now()-interval '1 day') >= 300 then return; end if;
 select p.id into target from public.profiles p join auth.users u on u.id=p.id where u.email=_login||'@smiaup.local' and p.status='approved';
 if target is null then return; end if;
 if exists(select 1 from public.password_recoveries where user_id=target and created_at > now()-interval '1 hour') then return; end if;
 insert into public.password_recoveries(user_id,login_name,details) values(target,_login,trim(_details));
end $$;
revoke all on function public.request_password_recovery(text,text) from public;
grant execute on function public.request_password_recovery(text,text) to anon,authenticated;
create or replace function public.decide_password_recovery(_id uuid,_hash text default null) returns void language plpgsql security definer set search_path=public as $$
declare r public.password_recoveries; actor text;
begin
 if not public.is_admin() then raise exception 'Apenas ADMs podem decidir.'; end if;
 select * into r from public.password_recoveries where id=_id for update;
 if r.id is null or r.status not in ('pending','approved') then raise exception 'Pedido indisponível.'; end if;
 if not exists(select 1 from public.profiles where id=r.user_id and status='approved') then raise exception 'Conta indisponível.'; end if;
 if _hash is not null and _hash !~ '^[a-f0-9]{64}$' then raise exception 'Código inválido.'; end if;
 update public.password_recoveries set status=case when _hash is null then 'rejected' else 'approved' end,code_hash=_hash,expires_at=case when _hash is null then null else now()+interval '1 hour' end,decided_by=auth.uid() where id=_id;
 select display_name into actor from public.profiles where id=auth.uid();
 insert into public.admin_log(actor_id,actor_name,action,target) values(auth.uid(),coalesce(actor,''),case when _hash is null then 'recovery_rejected' else 'recovery_approved' end,r.login_name);
end $$;
revoke all on function public.decide_password_recovery(uuid,text) from public,anon;
grant execute on function public.decide_password_recovery(uuid,text) to authenticated;
create or replace function public.claim_password_recovery(_login text,_hash text) returns uuid language plpgsql security definer set search_path=public as $$
declare r public.password_recoveries;
begin
 select * into r from public.password_recoveries where login_name=_login and status='approved' and code_hash=_hash and expires_at>now() order by created_at desc limit 1 for update;
 if r.id is null or not exists(select 1 from public.profiles where id=r.user_id and status='approved') then return null; end if;
 update public.password_recoveries set status='processing' where id=r.id;
 return r.id;
end $$;
revoke all on function public.claim_password_recovery(text,text) from public,anon,authenticated;
grant execute on function public.claim_password_recovery(text,text) to service_role;