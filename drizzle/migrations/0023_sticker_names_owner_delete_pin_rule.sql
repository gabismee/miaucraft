alter table public.stickers add column name text not null default '';
alter table public.stickers add constraint stickers_name_len check (char_length(name) <= 30);
grant insert (name) on public.stickers to authenticated;

create or replace function public.stickers_on_create()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_when = 'BEFORE' then
    new.name := btrim(new.name);
    if char_length(new.name) < 1 then
      raise exception 'Dê um nome ao sticker.';
    end if;
    if (select count(*) from public.stickers s where s.author_id = new.author_id) >= 200 then
      raise exception 'Você já criou o máximo de 200 stickers.';
    end if;
    return new;
  end if;
  insert into public.sticker_saves (sticker_id, user_id) values (new.id, new.author_id) on conflict do nothing;
  return new;
end $$;
revoke execute on function public.stickers_on_create() from public, anon, authenticated;

alter policy stickers_delete on public.stickers
  using ((select public.is_approved()) and author_id = (select auth.uid()));

create or replace function public.set_message_pinned(_id uuid, _pinned boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.messages m set pinned = _pinned
    where m.id = _id and m.deleted = false and public.is_approved() and (
      public.is_admin()
      or exists (select 1 from public.communities c where c.id = m.community_id and c.created_by = auth.uid())
      or exists (select 1 from public.community_members cm where cm.community_id = m.community_id and cm.user_id = auth.uid() and cm.role = 'admin')
    );
  if not found then raise exception 'Só ADM ou quem criou a comunidade pode fixar mensagens.'; end if;
end $$;
revoke execute on function public.set_message_pinned(uuid, boolean) from public, anon;
grant execute on function public.set_message_pinned(uuid, boolean) to authenticated;