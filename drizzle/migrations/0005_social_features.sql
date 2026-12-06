-- ===== profile: bio + cover =====
alter table public.profiles add column bio text not null default '';
alter table public.profiles add column cover_url text;
alter table public.profiles add constraint profiles_bio_len check (char_length(bio) <= 300);
grant update (bio, cover_url) on public.profiles to authenticated;

-- ===== follows =====
create table public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint follows_not_self check (follower_id <> following_id)
);
create index follows_following_idx on public.follows (following_id);
grant select, insert, delete on public.follows to authenticated;
grant all on public.follows to service_role;
alter table public.follows enable row level security;
create policy "follows_select" on public.follows for select to authenticated using ((select public.is_approved()));
create policy "follows_insert" on public.follows for insert to authenticated
  with check ((select public.is_approved()) and follower_id = (select auth.uid()));
create policy "follows_delete" on public.follows for delete to authenticated
  using (follower_id = (select auth.uid()));

-- ===== reposts =====
alter table public.posts add column repost_of uuid references public.posts(id) on delete cascade;
create index posts_repost_of_idx on public.posts (repost_of) where repost_of is not null;
create unique index posts_one_repost_per_member on public.posts (author_id, repost_of) where repost_of is not null;

create or replace function public.posts_check_repost()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.repost_of is not null then
    if not exists (select 1 from public.posts p where p.id = new.repost_of and p.repost_of is null) then
      raise exception 'Só é possível republicar uma publicação original';
    end if;
    new.content := '';
    new.image_url := null;
  end if;
  return new;
end;
$$;
create trigger posts_check_repost before insert or update on public.posts
  for each row execute function public.posts_check_repost();

-- ===== polls =====
create table public.poll_options (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 80),
  position int not null default 0,
  unique (id, post_id)
);
create index poll_options_post_idx on public.poll_options (post_id, position);
grant select, insert on public.poll_options to authenticated;
grant all on public.poll_options to service_role;
alter table public.poll_options enable row level security;
create policy "poll_options_select" on public.poll_options for select to authenticated using ((select public.is_approved()));
create policy "poll_options_insert" on public.poll_options for insert to authenticated
  with check ((select public.is_approved())
    and post_id in (select p.id from public.posts p where p.author_id = (select auth.uid()) and p.repost_of is null));

create table public.poll_votes (
  post_id uuid not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  option_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id),
  foreign key (option_id, post_id) references public.poll_options (id, post_id) on delete cascade
);
create index poll_votes_option_idx on public.poll_votes (option_id, post_id);
create index poll_votes_user_idx on public.poll_votes (user_id);
grant select, insert, delete on public.poll_votes to authenticated;
grant all on public.poll_votes to service_role;
alter table public.poll_votes enable row level security;
create policy "poll_votes_select" on public.poll_votes for select to authenticated using ((select public.is_approved()));
create policy "poll_votes_insert" on public.poll_votes for insert to authenticated
  with check ((select public.is_approved()) and user_id = (select auth.uid()));
create policy "poll_votes_delete" on public.poll_votes for delete to authenticated
  using (user_id = (select auth.uid()));

-- ===== edit comments =====
alter table public.post_comments add column edited_at timestamptz;
grant update (content) on public.post_comments to authenticated;
create policy "post_comments_update" on public.post_comments for update to authenticated
  using ((select public.is_approved()) and author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));
create or replace function public.post_comments_mark_edited()
returns trigger language plpgsql set search_path = public as $$
begin
  if length(trim(new.content)) = 0 then raise exception 'Comentário vazio'; end if;
  new.content := left(trim(new.content), 1000);
  new.edited_at := now();
  return new;
end;
$$;
create trigger post_comments_mark_edited before update on public.post_comments
  for each row execute function public.post_comments_mark_edited();

-- ===== communities: image + membership =====
alter table public.communities add column image_url text;

create table public.community_members (
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (community_id, user_id)
);
create index community_members_user_idx on public.community_members (user_id, community_id);
grant select, insert, delete on public.community_members to authenticated;
grant all on public.community_members to service_role;
alter table public.community_members enable row level security;
create policy "community_members_select" on public.community_members for select to authenticated using ((select public.is_approved()));
create policy "community_members_insert" on public.community_members for insert to authenticated
  with check ((select public.is_approved()) and user_id = (select auth.uid()));
create policy "community_members_delete" on public.community_members for delete to authenticated
  using (user_id = (select auth.uid()));

insert into public.community_members (community_id, user_id)
  select distinct community_id, author_id from public.messages
  union
  select id, created_by from public.communities where created_by is not null
on conflict do nothing;

create or replace function public.community_add_creator()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.created_by is not null then
    insert into public.community_members (community_id, user_id) values (new.id, new.created_by)
      on conflict do nothing;
  end if;
  return new;
end;
$$;
revoke execute on function public.community_add_creator() from public, anon, authenticated;
create trigger community_add_creator after insert on public.communities
  for each row execute function public.community_add_creator();

drop policy "messages_insert" on public.messages;
create policy "messages_insert" on public.messages for insert to authenticated
  with check ((select public.is_approved()) and author_id = (select auth.uid())
              and deleted = false and edited_at is null and pinned = false
              and community_id in (select cm.community_id from public.community_members cm where cm.user_id = (select auth.uid())));

create or replace function public.unread_counts()
returns table (community_id uuid, unread bigint)
language sql stable security invoker set search_path = public as $$
  select m.community_id, count(*)::bigint
  from public.messages m
  join public.community_members cm on cm.community_id = m.community_id and cm.user_id = auth.uid()
  left join public.community_reads r on r.community_id = m.community_id and r.user_id = auth.uid()
  where m.author_id <> auth.uid()
    and m.deleted = false
    and m.created_at > coalesce(r.last_read_at, 'epoch'::timestamptz)
    and m.author_id not in (select b.blocked_id from public.user_blocks b where b.blocker_id = auth.uid())
  group by m.community_id
$$;

-- ===== notifications =====
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('like', 'comment', 'follow', 'repost')),
  post_id uuid references public.posts(id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_actor_idx on public.notifications (actor_id);
create index notifications_post_idx on public.notifications (post_id);
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "notifications_select" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "notifications_update" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "notifications_delete" on public.notifications for delete to authenticated
  using (user_id = (select auth.uid()));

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
  end if;

  if _user is null or _user = _actor then return new; end if;
  if exists (select 1 from public.user_blocks b where b.blocker_id = _user and b.blocked_id = _actor) then return new; end if;
  -- liking/following/reposting again does not notify twice
  if _kind <> 'comment' and exists (
    select 1 from public.notifications n
    where n.user_id = _user and n.actor_id = _actor and n.kind = _kind and n.post_id is not distinct from _post
  ) then return new; end if;

  insert into public.notifications (user_id, actor_id, kind, post_id) values (_user, _actor, _kind, _post);
  return new;
end;
$$;
revoke execute on function public.notify_from_activity() from public, anon, authenticated;
create trigger notify_like after insert on public.post_likes for each row execute function public.notify_from_activity();
create trigger notify_comment after insert on public.post_comments for each row execute function public.notify_from_activity();
create trigger notify_follow after insert on public.follows for each row execute function public.notify_from_activity();
create trigger notify_repost after insert on public.posts for each row execute function public.notify_from_activity();