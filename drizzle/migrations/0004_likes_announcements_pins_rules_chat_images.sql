create table public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index post_likes_user_idx on public.post_likes (user_id);
grant select, insert, delete on public.post_likes to authenticated;
grant all on public.post_likes to service_role;
alter table public.post_likes enable row level security;
create policy "post_likes_select" on public.post_likes for select to authenticated using ((select public.is_approved()));
create policy "post_likes_insert" on public.post_likes for insert to authenticated
  with check ((select public.is_approved()) and user_id = (select auth.uid()));
create policy "post_likes_delete" on public.post_likes for delete to authenticated
  using (user_id = (select auth.uid()));

alter table public.messages add column image_url text;
alter table public.messages add column pinned boolean not null default false;
create index messages_pinned_idx on public.messages (community_id) where pinned;

drop policy "messages_insert" on public.messages;
create policy "messages_insert" on public.messages for insert to authenticated
  with check ((select public.is_approved()) and author_id = (select auth.uid())
              and deleted = false and edited_at is null and pinned = false);

alter table public.communities add column rules text not null default '';

create or replace function public.set_message_pinned(_id uuid, _pinned boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'Apenas a administração pode fixar mensagens'; end if;
  update public.messages set pinned = _pinned where id = _id and deleted = false;
end;
$$;

create or replace function public.delete_message(_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_approved() then raise exception 'Conta não autorizada'; end if;
  update public.messages set content = '', image_url = null, deleted = true, pinned = false
    where id = _id and (author_id = auth.uid() or public.is_staff());
  if not found then raise exception 'Sem permissão para excluir esta mensagem'; end if;
end;
$$;

create or replace function public.set_community_rules(_id uuid, _rules text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_approved() then raise exception 'Conta não autorizada'; end if;
  update public.communities set rules = left(trim(coalesce(_rules, '')), 2000)
    where id = _id and (created_by = auth.uid() or public.is_staff());
  if not found then raise exception 'Sem permissão para alterar as regras'; end if;
end;
$$;

revoke execute on function public.set_message_pinned(uuid, boolean) from public, anon;
revoke execute on function public.set_community_rules(uuid, text) from public, anon;
revoke execute on function public.delete_message(uuid) from public, anon;
grant execute on function public.set_message_pinned(uuid, boolean) to authenticated, service_role;
grant execute on function public.set_community_rules(uuid, text) to authenticated, service_role;
grant execute on function public.delete_message(uuid) to authenticated, service_role;

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles(id) on delete set null,
  content text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index announcements_author_idx on public.announcements (author_id);
create index announcements_active_idx on public.announcements (created_at desc) where active;
grant select, insert, delete on public.announcements to authenticated;
grant update (active) on public.announcements to authenticated;
grant all on public.announcements to service_role;
alter table public.announcements enable row level security;
create policy "announcements_select" on public.announcements for select to authenticated using ((select public.is_approved()));
create policy "announcements_insert" on public.announcements for insert to authenticated
  with check ((select public.is_staff()) and author_id = (select auth.uid()));
create policy "announcements_update" on public.announcements for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "announcements_delete" on public.announcements for delete to authenticated using ((select public.is_staff()));