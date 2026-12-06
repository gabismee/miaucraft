alter table public.profiles add column minecraft_nick text not null default '';

comment on table public.invites is 'DEPRECATED: entry no longer uses invite codes; members request access and an admin approves.';

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  _name text;
  _mc text;
begin
  perform pg_advisory_xact_lock(7788991);
  _name := left(coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), 'Jogador'), 40);
  _mc := left(trim(coalesce(new.raw_user_meta_data->>'minecraft_nick', '')), 32);
  if not exists (select 1 from public.profiles) then
    insert into public.profiles (id, display_name, minecraft_nick, status) values (new.id, _name, _mc, 'approved');
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  else
    insert into public.profiles (id, display_name, minecraft_nick, status) values (new.id, _name, _mc, 'pending');
  end if;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;