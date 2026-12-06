create type public.app_role as enum ('admin', 'moderator', 'user');

-- ===== profiles =====
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Jogador',
  avatar_url text,
  status text not null default 'pending' check (status in ('pending','approved','rejected','banned')),
  created_at timestamptz not null default now()
);
grant select on public.profiles to authenticated;
grant update (display_name, avatar_url) on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

-- ===== user_roles =====
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

-- ===== helper functions =====
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.is_approved()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'approved')
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_approved() and public.has_role(auth.uid(), 'admin')
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_approved() and (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'moderator'))
$$;

revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
revoke execute on function public.is_approved() from public, anon;
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.is_staff() from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
grant execute on function public.is_approved() to authenticated, service_role;
grant execute on function public.is_admin() to authenticated, service_role;
grant execute on function public.is_staff() to authenticated, service_role;

create policy "profiles_select" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_approved()));
create policy "profiles_update_own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "user_roles_select" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_approved()));

-- ===== invites =====
create table public.invites (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  note text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  used_by uuid references public.profiles(id) on delete set null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index invites_created_by_idx on public.invites (created_by);
create index invites_used_by_idx on public.invites (used_by);
grant select, insert, delete on public.invites to authenticated;
grant all on public.invites to service_role;
alter table public.invites enable row level security;
create policy "invites_select_admin" on public.invites for select to authenticated using ((select public.is_admin()));
create policy "invites_insert_admin" on public.invites for insert to authenticated
  with check ((select public.is_admin()) and created_by = (select auth.uid()) and used_by is null and used_at is null);
create policy "invites_delete_admin" on public.invites for delete to authenticated using ((select public.is_admin()));

-- ===== signup: invite-only, first account becomes admin =====
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  _name text;
  _code text;
  _invite uuid;
begin
  perform pg_advisory_xact_lock(7788991);
  _name := left(coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), 'Jogador'), 40);
  if not exists (select 1 from public.profiles) then
    insert into public.profiles (id, display_name, status) values (new.id, _name, 'approved');
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  else
    _code := upper(trim(coalesce(new.raw_user_meta_data->>'invite_code', '')));
    select id into _invite from public.invites where code = _code and used_by is null for update;
    if _invite is null then
      raise exception 'Convite inválido ou já utilizado';
    end if;
    insert into public.profiles (id, display_name, status) values (new.id, _name, 'pending');
    update public.invites set used_by = new.id, used_at = now() where id = _invite;
  end if;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.signup_status(_code text)
returns text language sql stable security definer set search_path = public as $$
  select case
    when not exists (select 1 from public.profiles) then 'first'
    when exists (select 1 from public.invites where code = upper(trim(coalesce(_code, ''))) and used_by is null) then 'valid'
    else 'invalid'
  end
$$;
revoke execute on function public.signup_status(text) from public;
grant execute on function public.signup_status(text) to anon, authenticated, service_role;

-- ===== admin actions =====
create or replace function public.admin_set_member_status(_user uuid, _status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Apenas administradores'; end if;
  if _user = auth.uid() then raise exception 'Você não pode alterar a própria conta'; end if;
  if _status not in ('pending','approved','rejected','banned') then raise exception 'Situação inválida'; end if;
  update public.profiles set status = _status where id = _user;
end;
$$;

create or replace function public.admin_set_role(_user uuid, _role public.app_role)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Apenas administradores'; end if;
  if _user = auth.uid() then raise exception 'Você não pode alterar o próprio cargo'; end if;
  delete from public.user_roles where user_id = _user;
  if _role <> 'user' then
    insert into public.user_roles (user_id, role) values (_user, _role);
  end if;
end;
$$;
revoke execute on function public.admin_set_member_status(uuid, text) from public, anon;
revoke execute on function public.admin_set_role(uuid, public.app_role) from public, anon;
grant execute on function public.admin_set_member_status(uuid, text) to authenticated, service_role;
grant execute on function public.admin_set_role(uuid, public.app_role) to authenticated, service_role;

-- ===== posts =====
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '',
  image_url text,
  created_at timestamptz not null default now()
);
create index posts_author_idx on public.posts (author_id);
create index posts_created_idx on public.posts (created_at desc);
grant select, insert, update, delete on public.posts to authenticated;
grant all on public.posts to service_role;
alter table public.posts enable row level security;
create policy "posts_select" on public.posts for select to authenticated using ((select public.is_approved()));
create policy "posts_insert" on public.posts for insert to authenticated
  with check ((select public.is_approved()) and author_id = (select auth.uid()));
create policy "posts_update" on public.posts for update to authenticated
  using ((select public.is_approved()) and author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));
create policy "posts_delete" on public.posts for delete to authenticated
  using (((select public.is_approved()) and author_id = (select auth.uid())) or (select public.is_staff()));

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);
create index post_comments_post_idx on public.post_comments (post_id, created_at);
create index post_comments_author_idx on public.post_comments (author_id);
grant select, insert, delete on public.post_comments to authenticated;
grant all on public.post_comments to service_role;
alter table public.post_comments enable row level security;
create policy "post_comments_select" on public.post_comments for select to authenticated using ((select public.is_approved()));
create policy "post_comments_insert" on public.post_comments for insert to authenticated
  with check ((select public.is_approved()) and author_id = (select auth.uid()));
create policy "post_comments_delete" on public.post_comments for delete to authenticated
  using (((select public.is_approved()) and author_id = (select auth.uid())) or (select public.is_staff()));

-- ===== forum =====
create table public.forum_topics (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  category text not null default 'geral' check (category in ('sugestao','duvida','geral')),
  title text not null,
  body text not null default '',
  created_at timestamptz not null default now()
);
create index forum_topics_author_idx on public.forum_topics (author_id);
create index forum_topics_created_idx on public.forum_topics (created_at desc);
grant select, insert, delete on public.forum_topics to authenticated;
grant all on public.forum_topics to service_role;
alter table public.forum_topics enable row level security;
create policy "forum_topics_select" on public.forum_topics for select to authenticated using ((select public.is_approved()));
create policy "forum_topics_insert" on public.forum_topics for insert to authenticated
  with check ((select public.is_approved()) and author_id = (select auth.uid()));
create policy "forum_topics_delete" on public.forum_topics for delete to authenticated
  using (((select public.is_approved()) and author_id = (select auth.uid())) or (select public.is_staff()));

create table public.forum_replies (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.forum_topics(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
create index forum_replies_topic_idx on public.forum_replies (topic_id, created_at);
create index forum_replies_author_idx on public.forum_replies (author_id);
grant select, insert, delete on public.forum_replies to authenticated;
grant all on public.forum_replies to service_role;
alter table public.forum_replies enable row level security;
create policy "forum_replies_select" on public.forum_replies for select to authenticated using ((select public.is_approved()));
create policy "forum_replies_insert" on public.forum_replies for insert to authenticated
  with check ((select public.is_approved()) and author_id = (select auth.uid()));
create policy "forum_replies_delete" on public.forum_replies for delete to authenticated
  using (((select public.is_approved()) and author_id = (select auth.uid())) or (select public.is_staff()));

-- ===== support =====
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'suporte' check (kind in ('erro','suporte')),
  title text not null,
  description text not null default '',
  status text not null default 'aberto' check (status in ('aberto','em_andamento','resolvido')),
  staff_response text not null default '',
  created_at timestamptz not null default now()
);
create index support_tickets_author_idx on public.support_tickets (author_id, created_at desc);
grant select, insert on public.support_tickets to authenticated;
grant update (status, staff_response) on public.support_tickets to authenticated;
grant all on public.support_tickets to service_role;
alter table public.support_tickets enable row level security;
create policy "support_select" on public.support_tickets for select to authenticated
  using (((select public.is_approved()) and author_id = (select auth.uid())) or (select public.is_staff()));
create policy "support_insert" on public.support_tickets for insert to authenticated
  with check ((select public.is_approved()) and author_id = (select auth.uid()) and status = 'aberto' and staff_response = '');
create policy "support_update_staff" on public.support_tickets for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

-- ===== communities & chat =====
create table public.communities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  topic text not null default '',
  description text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index communities_created_by_idx on public.communities (created_by);
grant select, insert, delete on public.communities to authenticated;
grant all on public.communities to service_role;
alter table public.communities enable row level security;
create policy "communities_select" on public.communities for select to authenticated using ((select public.is_approved()));
create policy "communities_insert" on public.communities for insert to authenticated
  with check ((select public.is_approved()) and created_by = (select auth.uid()));
create policy "communities_delete" on public.communities for delete to authenticated
  using (((select public.is_approved()) and created_by = (select auth.uid())) or (select public.is_staff()));

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  deleted boolean not null default false,
  edited_at timestamptz,
  created_at timestamptz not null default now()
);
create index messages_community_idx on public.messages (community_id, created_at desc);
create index messages_author_idx on public.messages (author_id);
grant select, insert on public.messages to authenticated;
grant all on public.messages to service_role;
alter table public.messages enable row level security;
create policy "messages_select" on public.messages for select to authenticated using ((select public.is_approved()));
create policy "messages_insert" on public.messages for insert to authenticated
  with check ((select public.is_approved()) and author_id = (select auth.uid()) and deleted = false and edited_at is null);

create or replace function public.edit_message(_id uuid, _content text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_approved() then raise exception 'Conta não autorizada'; end if;
  if length(trim(coalesce(_content, ''))) = 0 then raise exception 'Mensagem vazia'; end if;
  update public.messages set content = left(trim(_content), 2000), edited_at = now()
    where id = _id and author_id = auth.uid() and deleted = false;
  if not found then raise exception 'Você só pode editar as próprias mensagens'; end if;
end;
$$;

create or replace function public.delete_message(_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_approved() then raise exception 'Conta não autorizada'; end if;
  update public.messages set content = '', deleted = true
    where id = _id and (author_id = auth.uid() or public.is_staff());
  if not found then raise exception 'Sem permissão para excluir esta mensagem'; end if;
end;
$$;
revoke execute on function public.edit_message(uuid, text) from public, anon;
revoke execute on function public.delete_message(uuid) from public, anon;
grant execute on function public.edit_message(uuid, text) to authenticated, service_role;
grant execute on function public.delete_message(uuid) to authenticated, service_role;

create table public.community_reads (
  user_id uuid not null references public.profiles(id) on delete cascade,
  community_id uuid not null references public.communities(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (user_id, community_id)
);
create index community_reads_community_idx on public.community_reads (community_id);
grant select, insert, update on public.community_reads to authenticated;
grant all on public.community_reads to service_role;
alter table public.community_reads enable row level security;
create policy "reads_select" on public.community_reads for select to authenticated using (user_id = (select auth.uid()));
create policy "reads_insert" on public.community_reads for insert to authenticated with check (user_id = (select auth.uid()));
create policy "reads_update" on public.community_reads for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);
create index user_blocks_blocked_idx on public.user_blocks (blocked_id);
grant select, insert, delete on public.user_blocks to authenticated;
grant all on public.user_blocks to service_role;
alter table public.user_blocks enable row level security;
create policy "blocks_select" on public.user_blocks for select to authenticated using (blocker_id = (select auth.uid()));
create policy "blocks_insert" on public.user_blocks for insert to authenticated
  with check (blocker_id = (select auth.uid()) and blocked_id <> (select auth.uid()));
create policy "blocks_delete" on public.user_blocks for delete to authenticated using (blocker_id = (select auth.uid()));

create table public.message_reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null default '',
  status text not null default 'pendente' check (status in ('pendente','resolvida')),
  created_at timestamptz not null default now()
);
create index message_reports_message_idx on public.message_reports (message_id);
create index message_reports_reporter_idx on public.message_reports (reporter_id);
grant select, insert on public.message_reports to authenticated;
grant update (status) on public.message_reports to authenticated;
grant all on public.message_reports to service_role;
alter table public.message_reports enable row level security;
create policy "reports_select_staff" on public.message_reports for select to authenticated using ((select public.is_staff()));
create policy "reports_insert" on public.message_reports for insert to authenticated
  with check ((select public.is_approved()) and reporter_id = (select auth.uid()) and status = 'pendente');
create policy "reports_update_staff" on public.message_reports for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

create or replace function public.unread_counts()
returns table (community_id uuid, unread bigint)
language sql stable security invoker set search_path = public as $$
  select m.community_id, count(*)::bigint
  from public.messages m
  left join public.community_reads r on r.community_id = m.community_id and r.user_id = auth.uid()
  where m.author_id <> auth.uid()
    and m.deleted = false
    and m.created_at > coalesce(r.last_read_at, 'epoch'::timestamptz)
    and m.author_id not in (select b.blocked_id from public.user_blocks b where b.blocker_id = auth.uid())
  group by m.community_id
$$;
revoke execute on function public.unread_counts() from public, anon;
grant execute on function public.unread_counts() to authenticated, service_role;

alter publication supabase_realtime add table public.messages;

-- ===== storage (bucket "media") =====
create policy "media_insert_own_folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_approved()));
create policy "media_update_own_folder" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "media_delete_own_folder" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ===== starter communities =====
insert into public.communities (name, topic, description) values
  ('Mineração', 'Mineração', 'Só papo de mineração: cavernas, minérios, picaretas e farms.'),
  ('Construção', 'Construção', 'Só papo de construção: casas, castelos, redstone e decoração.');
