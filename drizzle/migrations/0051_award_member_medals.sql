create or replace function public.award_member_medal(_user uuid, _medal text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Apenas administradores'; end if;
  if _medal not in ('valeu-natalina-2026') then raise exception 'Medalha inválida'; end if;
  if not exists (select 1 from public.profiles where id = _user) then raise exception 'Membro não encontrado'; end if;
  insert into public.member_medals (user_id, medal_id, awarded_by)
  values (_user, _medal, auth.uid())
  on conflict (user_id, medal_id) do nothing;
  perform public.write_admin_log('medal_awarded',
    (select display_name from public.profiles where id = _user), _medal);
end $$;

create or replace function public.remove_member_medal(_user uuid, _medal text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Apenas administradores'; end if;
  if _medal not in ('valeu-natalina-2026') then raise exception 'Medalha inválida'; end if;
  delete from public.member_medals where user_id = _user and medal_id = _medal;
  perform public.write_admin_log('medal_removed',
    (select display_name from public.profiles where id = _user), _medal);
end $$;

revoke execute on function public.award_member_medal(uuid, text) from public, anon, authenticated;
revoke execute on function public.remove_member_medal(uuid, text) from public, anon, authenticated;
grant execute on function public.award_member_medal(uuid, text) to authenticated;
grant execute on function public.remove_member_medal(uuid, text) to authenticated;