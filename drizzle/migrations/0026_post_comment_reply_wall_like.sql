-- ===== posts: responder comentário de alguém =====
alter table public.post_comments add column reply_to uuid references public.post_comments(id) on delete cascade;
create index post_comments_reply_idx on public.post_comments (reply_to);

-- ===== perfil: curtir recado do mural (tabela já existe na 0024; garantir permissão) =====
create policy if not exists wall_message_likes_select on public.wall_message_likes for select to authenticated using ((select public.is_approved()));
create policy if not exists wall_message_likes_insert on public.wall_message_likes for insert to authenticated
  with check ((select public.is_approved()) and user_id = (select auth.uid()));
create policy if not exists wall_message_likes_delete on public.wall_message_likes for delete to authenticated
  using (user_id = (select auth.uid()));
