-- ===== posts: hard safety cap (the visible limit is enforced by the app) =====
alter table public.posts add constraint posts_content_len check (char_length(content) <= 10000);

-- ===== chat: replies + mentions =====
alter table public.messages add column reply_to uuid references public.messages(id) on delete set null;
alter table public.messages add column mentions uuid[] not null default '{}';
create index messages_reply_to_idx on public.messages (reply_to) where reply_to is not null;

drop policy "messages_insert" on public.messages;
create policy "messages_insert" on public.messages for insert to authenticated
  with check ((select public.is_approved()) and author_id = (select auth.uid())
              and deleted = false and edited_at is null and pinned = false
              and cardinality(mentions) <= 20
              and community_id in (select cm.community_id from public.community_members cm where cm.user_id = (select auth.uid())));

create or replace function public.messages_check_reply()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.reply_to is not null and not exists (
    select 1 from public.messages m where m.id = new.reply_to and m.community_id = new.community_id
  ) then
    new.reply_to := null;
  end if;
  return new;
end;
$$;
create trigger messages_check_reply before insert on public.messages
  for each row execute function public.messages_check_reply();

alter table public.notifications add column community_id uuid references public.communities(id) on delete cascade;
create index notifications_community_idx on public.notifications (community_id);
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('like', 'comment', 'follow', 'repost', 'mention'));

create or replace function public.notify_mentions()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, actor_id, kind, community_id)
  select p.id, new.author_id, 'mention', new.community_id
  from public.profiles p
  where p.id = any(new.mentions)
    and p.id <> new.author_id
    and p.status = 'approved'
    and not exists (select 1 from public.user_blocks b where b.blocker_id = p.id and b.blocked_id = new.author_id);
  return new;
end;
$$;
revoke execute on function public.notify_mentions() from public, anon, authenticated;
create trigger notify_mentions after insert on public.messages
  for each row execute function public.notify_mentions();

-- ===== chat: reactions =====
create table public.message_reactions (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null check (emoji in ('👍', '❤️', '😂', '😮', '😢', '🎉')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);
create index message_reactions_user_idx on public.message_reactions (user_id);
grant select, insert, delete on public.message_reactions to authenticated;
grant all on public.message_reactions to service_role;
alter table public.message_reactions enable row level security;
create policy "message_reactions_select" on public.message_reactions for select to authenticated using ((select public.is_approved()));
create policy "message_reactions_insert" on public.message_reactions for insert to authenticated
  with check ((select public.is_approved()) and user_id = (select auth.uid()));
create policy "message_reactions_delete" on public.message_reactions for delete to authenticated
  using (user_id = (select auth.uid()));

-- ===== chat: polls =====
create table public.message_poll_options (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 80),
  position int not null default 0,
  unique (id, message_id)
);
create index message_poll_options_message_idx on public.message_poll_options (message_id, position);
grant select, insert on public.message_poll_options to authenticated;
grant all on public.message_poll_options to service_role;
alter table public.message_poll_options enable row level security;
create policy "message_poll_options_select" on public.message_poll_options for select to authenticated using ((select public.is_approved()));
create policy "message_poll_options_insert" on public.message_poll_options for insert to authenticated
  with check ((select public.is_approved())
    and message_id in (select m.id from public.messages m where m.author_id = (select auth.uid()) and m.deleted = false));

create table public.message_poll_votes (
  message_id uuid not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  option_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id),
  foreign key (option_id, message_id) references public.message_poll_options (id, message_id) on delete cascade
);
create index message_poll_votes_option_idx on public.message_poll_votes (option_id, message_id);
create index message_poll_votes_user_idx on public.message_poll_votes (user_id);
grant select, insert, delete on public.message_poll_votes to authenticated;
grant all on public.message_poll_votes to service_role;
alter table public.message_poll_votes enable row level security;
create policy "message_poll_votes_select" on public.message_poll_votes for select to authenticated using ((select public.is_approved()));
create policy "message_poll_votes_insert" on public.message_poll_votes for insert to authenticated
  with check ((select public.is_approved()) and user_id = (select auth.uid()));
create policy "message_poll_votes_delete" on public.message_poll_votes for delete to authenticated
  using (user_id = (select auth.uid()));

-- ===== server events (only ADMs publish) =====
create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  starts_at timestamptz not null,
  image_url text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index events_starts_idx on public.events (starts_at);
create index events_created_by_idx on public.events (created_by);
grant select, insert, delete on public.events to authenticated;
grant all on public.events to service_role;
alter table public.events enable row level security;
create policy "events_select" on public.events for select to authenticated using ((select public.is_approved()));
create policy "events_insert" on public.events for insert to authenticated
  with check ((select public.is_admin()) and created_by = (select auth.uid()));
create policy "events_delete" on public.events for delete to authenticated using ((select public.is_admin()));

-- ===== support attachments =====
alter table public.support_tickets add column attachment_url text;
alter table public.support_tickets add column attachment_name text not null default '';