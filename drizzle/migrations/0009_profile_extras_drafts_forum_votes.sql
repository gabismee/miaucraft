-- ===== profile: pronouns, flags, music =====
alter table public.profiles
  add column pronouns text not null default '' check (char_length(pronouns) <= 30),
  add column flags text[] not null default '{}' check (cardinality(flags) <= 3),
  add column music_track_id bigint,
  add column music_title text check (char_length(music_title) <= 200),
  add column music_artist text check (char_length(music_artist) <= 200),
  add column music_preview_url text check (music_preview_url ~ '^https://[a-z0-9.-]+\.(apple\.com|mzstatic\.com)/' and char_length(music_preview_url) <= 600),
  add column music_artwork_url text check (music_artwork_url ~ '^https://[a-z0-9.-]+\.(apple\.com|mzstatic\.com)/' and char_length(music_artwork_url) <= 600),
  add column music_start smallint not null default 0 check (music_start between 0 and 29);
grant update (pronouns, flags, music_track_id, music_title, music_artist, music_preview_url, music_artwork_url, music_start)
  on public.profiles to authenticated;

-- ===== post drafts =====
create table public.post_drafts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '' check (char_length(content) <= 8000),
  image_url text,
  poll_options text[] not null default '{}' check (cardinality(poll_options) <= 4),
  updated_at timestamptz not null default now()
);
create index post_drafts_author_idx on public.post_drafts (author_id, updated_at desc);
grant select, insert, update, delete on public.post_drafts to authenticated;
grant all on public.post_drafts to service_role;
alter table public.post_drafts enable row level security;
create policy "post_drafts_select" on public.post_drafts for select to authenticated
  using (author_id = (select auth.uid()));
create policy "post_drafts_insert" on public.post_drafts for insert to authenticated
  with check (author_id = (select auth.uid()) and (select public.is_approved()));
create policy "post_drafts_update" on public.post_drafts for update to authenticated
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
create policy "post_drafts_delete" on public.post_drafts for delete to authenticated
  using (author_id = (select auth.uid()));

-- ===== forum: nested replies + votes =====
alter table public.forum_replies add column parent_id uuid references public.forum_replies(id) on delete cascade;
create index forum_replies_parent_idx on public.forum_replies (parent_id);

create or replace function public.forum_replies_check_parent()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.parent_id is not null and not exists (
    select 1 from public.forum_replies r where r.id = new.parent_id and r.topic_id = new.topic_id
  ) then
    raise exception 'invalid parent reply';
  end if;
  return new;
end;
$$;
create trigger forum_replies_check_parent before insert on public.forum_replies
  for each row execute function public.forum_replies_check_parent();

create table public.forum_topic_votes (
  topic_id uuid not null references public.forum_topics(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  value smallint not null check (value in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (topic_id, user_id)
);
create index forum_topic_votes_user_idx on public.forum_topic_votes (user_id);
grant select, insert, update, delete on public.forum_topic_votes to authenticated;
grant all on public.forum_topic_votes to service_role;
alter table public.forum_topic_votes enable row level security;
create policy "forum_topic_votes_select" on public.forum_topic_votes for select to authenticated
  using ((select public.is_approved()));
create policy "forum_topic_votes_insert" on public.forum_topic_votes for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_approved()));
create policy "forum_topic_votes_update" on public.forum_topic_votes for update to authenticated
  using (user_id = (select auth.uid()) and (select public.is_approved())) with check (user_id = (select auth.uid()));
create policy "forum_topic_votes_delete" on public.forum_topic_votes for delete to authenticated
  using (user_id = (select auth.uid()));

create table public.forum_reply_votes (
  reply_id uuid not null references public.forum_replies(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  value smallint not null check (value in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (reply_id, user_id)
);
create index forum_reply_votes_user_idx on public.forum_reply_votes (user_id);
grant select, insert, update, delete on public.forum_reply_votes to authenticated;
grant all on public.forum_reply_votes to service_role;
alter table public.forum_reply_votes enable row level security;
create policy "forum_reply_votes_select" on public.forum_reply_votes for select to authenticated
  using ((select public.is_approved()));
create policy "forum_reply_votes_insert" on public.forum_reply_votes for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_approved()));
create policy "forum_reply_votes_update" on public.forum_reply_votes for update to authenticated
  using (user_id = (select auth.uid()) and (select public.is_approved())) with check (user_id = (select auth.uid()));
create policy "forum_reply_votes_delete" on public.forum_reply_votes for delete to authenticated
  using (user_id = (select auth.uid()));