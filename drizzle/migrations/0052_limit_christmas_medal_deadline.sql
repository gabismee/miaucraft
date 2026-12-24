create or replace function public.award_member_medal(_user uuid, _medal text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Apenas administradores'; end if;
  if _medal not in ('valeu-natalina-2026') then raise exception 'Medalha inválida'; end if;
  if now() >= (timestamp '2027-01-01 00:00:00' at time zone 'America/Sao_Paulo') then
    raise exception 'O prazo para entregar a medalha Valeu Natalina terminou em 31/12/2026.';
  end if;
  if not exists (select 1 from public.profiles where id = _user) then raise exception 'Membro não encontrado'; end if;
  insert into public.member_medals (user_id, medal_id, awarded_by)
  values (_user, _medal, auth.uid())
  on conflict (user_id, medal_id) do nothing;
  perform public.write_admin_log('medal_awarded',
    (select display_name from public.profiles where id = _user), _medal);
end $$;