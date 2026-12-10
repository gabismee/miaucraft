
-- ===== posts: responder comentário de alguém =====
alter table public.post_comments
add column if not exists reply_to uuid
references public.post_comments(id) on delete cascade;

create index if not exists post_comments_reply_idx
on public.post_comments (reply_to);

-- ===== perfil: curtir recado do mural =====

drop policy if exists wall_message_likes_select
on public.wall_message_likes;

create policy wall_message_likes_select
on public.wall_message_likes
for select to authenticated
using ((select public.is_approved()));

drop policy if exists wall_message_likes_insert
on public.wall_message_likes;

create policy wall_message_likes_insert
on public.wall_message_likes
for insert to authenticated
with check (
  (select public.is_approved())
  and user_id = (select auth.uid())
);

drop policy if exists wall_message_likes_delete
on public.wall_message_likes;

create policy wall_message_likes_delete
on public.wall_message_likes
for delete to authenticated
using (user_id = (select auth.uid()));
