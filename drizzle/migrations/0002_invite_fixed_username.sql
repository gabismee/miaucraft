alter table public.invites add column username text not null default ''
  check (username = '' or username ~ '^[a-z0-9_.]{3,24}$');

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  _name text;
  _code text;
  _invite uuid;
  _login text;
begin
  perform pg_advisory_xact_lock(7788991);
  _name := left(coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), 'Jogador'), 40);
  _login := lower(split_part(coalesce(new.email, ''), '@', 1));
  if not exists (select 1 from public.profiles) then
    insert into public.profiles (id, display_name, status) values (new.id, _name, 'approved');
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  else
    _code := upper(trim(coalesce(new.raw_user_meta_data->>'invite_code', '')));
    select id into _invite from public.invites
      where code = _code and used_by is null and username <> '' and username = _login
      for update;
    if _invite is null then
      raise exception 'Convite inválido, já utilizado ou feito para outro nome';
    end if;
    insert into public.profiles (id, display_name, status) values (new.id, _name, 'pending');
    update public.invites set used_by = new.id, used_at = now() where id = _invite;
  end if;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create or replace function public.signup_check(_code text, _username text)
returns text language sql stable security definer set search_path = public as $$
  select case
    when not exists (select 1 from public.profiles) then 'first'
    when exists (select 1 from public.invites
                 where code = upper(trim(coalesce(_code, ''))) and used_by is null
                   and username <> '' and username = lower(trim(coalesce(_username, '')))) then 'valid'
    when exists (select 1 from public.invites
                 where code = upper(trim(coalesce(_code, ''))) and used_by is null) then 'wrong_name'
    else 'invalid'
  end
$$;
revoke execute on function public.signup_check(text, text) from public;
grant execute on function public.signup_check(text, text) to anon, authenticated, service_role;