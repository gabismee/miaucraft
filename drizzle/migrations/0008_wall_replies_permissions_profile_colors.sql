-- ===== profile: wall permission + colours =====
alter table public.profiles
  add column wall_permission text not null default 'public' check (wall_permission in ('public', 'followers', 'private')),
  add column accent_color text check (accent_color ~ '^#[0-9a-fA-F]{6}$'),
  add column background_color text check (background_color ~ '^#[0-9a-fA-F]{6}$');
grant update (wall_permission, accent_color, background_color) on public.profiles to authenticated;

-- ===== wall: replies + editing =====
alter table public.wall_messages
  add column reply_to uuid references public.wall_messages(id) on delete cascade,
  add column edited_at timestamptz;
create index wall_messages_reply_idx on public.wall_messages (reply_to);
grant update (content) on public.wall_messages to authenticated;

-- Who may write on a wall: the owner always; others according to the owner's choice.
create or replace function public.can_write_wall(_profile uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_approved() and (
    _profile = auth.uid()
    or (
      not exists (select 1 from public.user_blocks b where b.blocker_id = _profile and b.blocked_id = auth.uid())
      and exists (
        select 1 from public.profiles p
        where p.id = _profile and (
          p.wall_permission = 'public'
          or (p.wall_permission = 'followers' and exists (
            select 1 from public.follows f where f.follower_id = auth.uid() and f.following_id = _profile
          ))
        )
      )
    )
  )
$$;
revoke execute on function public.can_write_wall(uuid) from public, anon;
grant execute on function public.can_write_wall(uuid) to authenticated, service_role;

drop policy "wall_messages_insert" on public.wall_messages;
create policy "wall_messages_insert" on public.wall_messages for insert to authenticated
  with check (author_id = (select auth.uid()) and (select public.can_write_wall(profile_id)));

create policy "wall_messages_update" on public.wall_messages for update to authenticated
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));

-- Replies stay on the same wall and are one level deep; editing stamps edited_at.
create or replace function public.wall_messages_check()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.reply_to is not null and not exists (
      select 1 from public.wall_messages w
      where w.id = new.reply_to and w.profile_id = new.profile_id and w.reply_to is null
    ) then
      raise exception 'invalid wall reply';
    end if;
    new.edited_at := null;
  elsif new.content is distinct from old.content then
    new.edited_at := now();
  end if;
  return new;
end;
$$;
create trigger wall_messages_check before insert or update on public.wall_messages
  for each row execute function public.wall_messages_check();

-- ===== notifications: wall replies =====
alter table public.notifications add column profile_id uuid references public.profiles(id) on delete cascade;
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('like', 'comment', 'follow', 'repost', 'mention', 'wall', 'wall_reply', 'announcement'));

create or replace function public.notify_from_activity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  _user uuid;
  _actor uuid;
  _kind text;
  _post uuid;
  _profile uuid;
begin
  if tg_table_name = 'post_likes' then
    _actor := new.user_id; _kind := 'like'; _post := new.post_id;
    select author_id into _user from public.posts where id = new.post_id;
  elsif tg_table_name = 'post_comments' then
    _actor := new.author_id; _kind := 'comment'; _post := new.post_id;
    select author_id into _user from public.posts where id = new.post_id;
  elsif tg_table_name = 'follows' then
    _actor := new.follower_id; _kind := 'follow'; _user := new.following_id;
  elsif tg_table_name = 'posts' then
    if new.repost_of is null then return new; end if;
    _actor := new.author_id; _kind := 'repost'; _post := new.repost_of;
    select author_id into _user from public.posts where id = new.repost_of;
  elsif tg_table_name = 'wall_messages' then
    _actor := new.author_id; _kind := 'wall'; _user := new.profile_id; _profile := new.profile_id;
    if new.reply_to is not null then
      select author_id into _user from public.wall_messages where id = new.reply_to;
      _kind := 'wall_reply';
      -- answering on your own thread tells the owner of the wall instead
      if _user = _actor then _user := new.profile_id; _kind := 'wall'; end if;
    end if;
  end if;

  if _user is null or _user = _actor then return new; end if;
  if exists (select 1 from public.user_blocks b where b.blocker_id = _user and b.blocked_id = _actor) then return new; end if;
  if exists (
    select 1 from public.profiles p
    where p.id = _user and (case when _kind = 'wall_reply' then 'wall' else _kind end) = any(p.muted_notifications)
  ) then return new; end if;
  -- liking/following/reposting again does not notify twice
  if _kind not in ('comment', 'wall', 'wall_reply') and exists (
    select 1 from public.notifications n
    where n.user_id = _user and n.actor_id = _actor and n.kind = _kind and n.post_id is not distinct from _post
  ) then return new; end if;

  insert into public.notifications (user_id, actor_id, kind, post_id, profile_id) values (_user, _actor, _kind, _post, _profile);
  return new;
end;
$$;