-- ===== column guards: default table grants made the column-level grants void =====
revoke update on public.profiles from anon, authenticated;
alter table public.profiles add column welcomed_at timestamptz;
comment on column public.profiles.welcomed_at is 'When the member dismissed the "an ADM approved you" screen; null = not seen yet';
update public.profiles set welcomed_at = now() where status = 'approved';
grant update (display_name, avatar_url, bio, cover_url, muted_notifications, wall_permission, accent_color, background_color,
  pronouns, flags, music_track_id, music_title, music_artist, music_preview_url, music_artwork_url, music_start, name_color,
  thought, music_length, music_youtube_id, background_image_url, name_color_2, name_font, welcomed_at)
  on public.profiles to authenticated;

revoke select on public.quiz_questions from anon, authenticated;
grant select (id, quiz_id, position, text, options) on public.quiz_questions to authenticated;

revoke update on public.wall_messages from anon, authenticated;
grant update (content) on public.wall_messages to authenticated;
revoke update on public.post_comments from anon, authenticated;
grant update (content) on public.post_comments to authenticated;
revoke update on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;
revoke update on public.wiki_entries from anon, authenticated;
grant update (title, category, body, image_url, updated_at) on public.wiki_entries to authenticated;
revoke update on public.market_listings from anon, authenticated;
grant update (closed) on public.market_listings to authenticated;

-- ===== community invites =====
create table public.community_invites (
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  invited_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (community_id, user_id)
);
create index community_invites_user_idx on public.community_invites (user_id, created_at desc);
create index community_invites_invited_by_idx on public.community_invites (invited_by);
revoke all on public.community_invites from anon, authenticated;
grant select, delete on public.community_invites to authenticated;
grant all on public.community_invites to service_role;
alter table public.community_invites enable row level security;
create policy community_invites_select on public.community_invites for select to authenticated
  using (
    user_id = (select auth.uid()) or invited_by = (select auth.uid())
    or community_id in (select cm.community_id from public.community_members cm where cm.user_id = (select auth.uid()))
  );
create policy community_invites_delete on public.community_invites for delete to authenticated
  using (user_id = (select auth.uid()) or invited_by = (select auth.uid()));

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('like', 'comment', 'follow', 'repost', 'mention', 'wall', 'wall_reply', 'announcement', 'invite'));

create or replace function public.invite_to_community(_community uuid, _user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare _me uuid := auth.uid();
begin
  if not public.is_approved() then raise exception 'Sem permissão para convidar'; end if;
  if _user = _me then raise exception 'Você já participa desta comunidade.'; end if;
  if not exists (select 1 from public.community_members m where m.community_id = _community and m.user_id = _me) then
    raise exception 'Entre na comunidade para convidar alguém.';
  end if;
  if not exists (select 1 from public.profiles p where p.id = _user and p.status = 'approved') then
    raise exception 'Essa pessoa não pode ser convidada.';
  end if;
  if exists (select 1 from public.community_members m where m.community_id = _community and m.user_id = _user) then
    raise exception 'Essa pessoa já participa desta comunidade.';
  end if;
  if exists (select 1 from public.user_blocks b where b.blocker_id = _user and b.blocked_id = _me) then
    raise exception 'Não foi possível convidar essa pessoa.';
  end if;
  insert into public.community_invites (community_id, user_id, invited_by) values (_community, _user, _me)
    on conflict do nothing;
  if not found then raise exception 'Essa pessoa já foi convidada para esta comunidade.'; end if;
  insert into public.notifications (user_id, actor_id, kind, community_id)
  select _user, _me, 'invite', _community
  where not exists (select 1 from public.profiles p where p.id = _user and 'invite' = any(p.muted_notifications));
end $$;
revoke execute on function public.invite_to_community(uuid, uuid) from public, anon;
grant execute on function public.invite_to_community(uuid, uuid) to authenticated, service_role;

create or replace function public.community_invites_clear()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.community_invites where community_id = new.community_id and user_id = new.user_id;
  return new;
end $$;
revoke execute on function public.community_invites_clear() from public, anon, authenticated;
create trigger community_invites_clear after insert on public.community_members
  for each row execute function public.community_invites_clear();

-- ===== stickers =====
create table public.stickers (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  image_url text not null,
  saves_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index stickers_author_idx on public.stickers (author_id);
revoke all on public.stickers from anon, authenticated;
grant select, delete on public.stickers to authenticated;
grant insert (author_id, image_url) on public.stickers to authenticated;
grant all on public.stickers to service_role;
alter table public.stickers enable row level security;
create policy stickers_select on public.stickers for select to authenticated using ((select public.is_approved()));
create policy stickers_insert on public.stickers for insert to authenticated
  with check ((select public.is_approved()) and author_id = (select auth.uid())
    and image_url like ((select auth.uid())::text || '/%'));
create policy stickers_delete on public.stickers for delete to authenticated
  using (((select public.is_approved()) and author_id = (select auth.uid())) or (select public.is_staff()));

create table public.sticker_saves (
  sticker_id uuid not null references public.stickers(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (sticker_id, user_id)
);
create index sticker_saves_user_idx on public.sticker_saves (user_id, created_at desc);
revoke all on public.sticker_saves from anon, authenticated;
grant select, insert, delete on public.sticker_saves to authenticated;
grant all on public.sticker_saves to service_role;
alter table public.sticker_saves enable row level security;
create policy sticker_saves_select on public.sticker_saves for select to authenticated using (user_id = (select auth.uid()));
create policy sticker_saves_insert on public.sticker_saves for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_approved()));
create policy sticker_saves_delete on public.sticker_saves for delete to authenticated using (user_id = (select auth.uid()));

create or replace function public.sticker_saves_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.stickers set saves_count = saves_count + 1 where id = new.sticker_id;
    return new;
  end if;
  update public.stickers set saves_count = greatest(saves_count - 1, 0) where id = old.sticker_id;
  return old;
end $$;
revoke execute on function public.sticker_saves_count() from public, anon, authenticated;
create trigger sticker_saves_count after insert or delete on public.sticker_saves
  for each row execute function public.sticker_saves_count();

create or replace function public.stickers_on_create()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_when = 'BEFORE' then
    if (select count(*) from public.stickers s where s.author_id = new.author_id) >= 200 then
      raise exception 'Você já criou o máximo de 200 stickers.';
    end if;
    return new;
  end if;
  insert into public.sticker_saves (sticker_id, user_id) values (new.id, new.author_id) on conflict do nothing;
  return new;
end $$;
revoke execute on function public.stickers_on_create() from public, anon, authenticated;
create trigger stickers_limit before insert on public.stickers for each row execute function public.stickers_on_create();
create trigger stickers_autosave after insert on public.stickers for each row execute function public.stickers_on_create();
create trigger stickers_log_delete after delete on public.stickers for each row execute function public.log_content_delete('sticker');

alter table public.messages add column sticker_id uuid references public.stickers(id) on delete set null;
create index messages_sticker_idx on public.messages (sticker_id) where sticker_id is not null;

create or replace function public.messages_check_sticker()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.sticker_id is not null and not exists (
    select 1 from public.sticker_saves s where s.sticker_id = new.sticker_id and s.user_id = new.author_id
  ) then
    raise exception 'Salve o sticker antes de usar no chat.';
  end if;
  return new;
end $$;
revoke execute on function public.messages_check_sticker() from public, anon, authenticated;
create trigger messages_check_sticker before insert on public.messages
  for each row execute function public.messages_check_sticker();