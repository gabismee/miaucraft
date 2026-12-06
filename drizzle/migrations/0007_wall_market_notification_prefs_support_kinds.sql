-- ===== notification preferences =====
alter table public.profiles add column muted_notifications text[] not null default '{}';
alter table public.profiles add constraint profiles_muted_len check (cardinality(muted_notifications) <= 20);
grant update (muted_notifications) on public.profiles to authenticated;

-- ===== profile wall =====
create table public.wall_messages (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 500),
  created_at timestamptz not null default now()
);
create index wall_messages_profile_idx on public.wall_messages (profile_id, created_at desc);
create index wall_messages_author_idx on public.wall_messages (author_id);
grant select, insert, delete on public.wall_messages to authenticated;
grant all on public.wall_messages to service_role;
alter table public.wall_messages enable row level security;
create policy "wall_messages_select" on public.wall_messages for select to authenticated using ((select public.is_approved()));
create policy "wall_messages_insert" on public.wall_messages for insert to authenticated
  with check ((select public.is_approved()) and author_id = (select auth.uid())
    and profile_id not in (select b.blocker_id from public.user_blocks b where b.blocked_id = (select auth.uid())));
create policy "wall_messages_delete" on public.wall_messages for delete to authenticated
  using (author_id = (select auth.uid()) or profile_id = (select auth.uid()) or (select public.is_staff()));

-- ===== market: trades and services =====
create table public.market_listings (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('troca', 'venda', 'servico', 'procuro')),
  title text not null check (char_length(title) between 2 and 80),
  description text not null default '' check (char_length(description) <= 1000),
  price text not null default '' check (char_length(price) <= 80),
  image_url text,
  closed boolean not null default false,
  created_at timestamptz not null default now()
);
create index market_listings_created_idx on public.market_listings (created_at desc);
create index market_listings_author_idx on public.market_listings (author_id);
grant select, insert, delete on public.market_listings to authenticated;
grant update (closed) on public.market_listings to authenticated;
grant all on public.market_listings to service_role;
alter table public.market_listings enable row level security;
create policy "market_listings_select" on public.market_listings for select to authenticated using ((select public.is_approved()));
create policy "market_listings_insert" on public.market_listings for insert to authenticated
  with check ((select public.is_approved()) and author_id = (select auth.uid()) and closed = false);
create policy "market_listings_update" on public.market_listings for update to authenticated
  using ((select public.is_approved()) and author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));
create policy "market_listings_delete" on public.market_listings for delete to authenticated
  using (((select public.is_approved()) and author_id = (select auth.uid())) or (select public.is_staff()));

-- ===== support: reports and suggestions =====
alter table public.support_tickets drop constraint support_tickets_kind_check;
alter table public.support_tickets add constraint support_tickets_kind_check
  check (kind in ('erro', 'suporte', 'denuncia', 'sugestao'));

-- ===== notifications: new kinds + respect each member's choices =====
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('like', 'comment', 'follow', 'repost', 'mention', 'wall', 'announcement'));

create or replace function public.notify_from_activity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  _user uuid;
  _actor uuid;
  _kind text;
  _post uuid;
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
    _actor := new.author_id; _kind := 'wall'; _user := new.profile_id;
  end if;

  if _user is null or _user = _actor then return new; end if;
  if exists (select 1 from public.user_blocks b where b.blocker_id = _user and b.blocked_id = _actor) then return new; end if;
  if exists (select 1 from public.profiles p where p.id = _user and _kind = any(p.muted_notifications)) then return new; end if;
  -- liking/following/reposting again does not notify twice
  if _kind not in ('comment', 'wall') and exists (
    select 1 from public.notifications n
    where n.user_id = _user and n.actor_id = _actor and n.kind = _kind and n.post_id is not distinct from _post
  ) then return new; end if;

  insert into public.notifications (user_id, actor_id, kind, post_id) values (_user, _actor, _kind, _post);
  return new;
end;
$$;
create trigger notify_wall after insert on public.wall_messages for each row execute function public.notify_from_activity();

create or replace function public.notify_mentions()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, actor_id, kind, community_id)
  select p.id, new.author_id, 'mention', new.community_id
  from public.profiles p
  where p.id = any(new.mentions)
    and p.id <> new.author_id
    and p.status = 'approved'
    and not ('mention' = any(p.muted_notifications))
    and not exists (select 1 from public.user_blocks b where b.blocker_id = p.id and b.blocked_id = new.author_id);
  return new;
end;
$$;

create or replace function public.notify_announcement()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.author_id is null then return new; end if;
  insert into public.notifications (user_id, actor_id, kind)
  select p.id, new.author_id, 'announcement'
  from public.profiles p
  where p.status = 'approved'
    and p.id <> new.author_id
    and not ('announcement' = any(p.muted_notifications));
  return new;
end;
$$;
revoke execute on function public.notify_announcement() from public, anon, authenticated;
create trigger notify_announcement after insert on public.announcements
  for each row execute function public.notify_announcement();