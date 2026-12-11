create table public.post_comment_likes (
 comment_id uuid not null references public.post_comments(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(comment_id,user_id)
);
revoke all on public.post_comment_likes from anon,authenticated;
grant select,insert,delete on public.post_comment_likes to authenticated;
grant all on public.post_comment_likes to service_role;
create index post_comment_likes_user_idx on public.post_comment_likes(user_id);
alter table public.post_comment_likes enable row level security;
create policy post_comment_likes_select on public.post_comment_likes for select to authenticated using ((select public.is_approved()));
create policy post_comment_likes_insert on public.post_comment_likes for insert to authenticated with check ((select public.is_approved()) and user_id=(select auth.uid()));
create policy post_comment_likes_delete on public.post_comment_likes for delete to authenticated using (user_id=(select auth.uid()));