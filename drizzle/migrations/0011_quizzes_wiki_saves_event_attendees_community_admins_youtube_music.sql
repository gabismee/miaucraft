-- ===== communities: length limits =====
alter table public.communities
  add constraint communities_name_len check (char_length(name) between 2 and 40) not valid,
  add constraint communities_topic_len check (char_length(topic) between 2 and 60) not valid,
  add constraint communities_description_len check (char_length(description) <= 300) not valid,
  add constraint communities_rules_len check (char_length(rules) <= 2000) not valid;

-- ===== community admins =====
alter table public.community_members
  add column role text not null default 'member' check (role in ('member', 'admin'));

drop policy community_members_insert on public.community_members;
create policy community_members_insert on public.community_members for insert to authenticated
  with check ((select public.is_approved()) and user_id = (select auth.uid()) and role = 'member');

create function public.can_manage_community(_community uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_approved() and (
    public.is_staff()
    or exists (select 1 from public.communities c where c.id = _community and c.created_by = auth.uid())
    or exists (select 1 from public.community_members m where m.community_id = _community and m.user_id = auth.uid() and m.role = 'admin')
  )
$$;
revoke execute on function public.can_manage_community(uuid) from public, anon;
grant execute on function public.can_manage_community(uuid) to authenticated, service_role;

create function public.set_community_admin(_community uuid, _user uuid, _admin boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_approved() then raise exception 'Conta não autorizada'; end if;
  if not (public.is_staff() or exists (select 1 from public.communities c where c.id = _community and c.created_by = auth.uid())) then
    raise exception 'Só quem criou a comunidade pode escolher os admins dela';
  end if;
  update public.community_members set role = case when _admin then 'admin' else 'member' end
    where community_id = _community and user_id = _user;
  if not found then raise exception 'Essa pessoa não está na comunidade'; end if;
end;
$$;
revoke execute on function public.set_community_admin(uuid, uuid, boolean) from public, anon;
grant execute on function public.set_community_admin(uuid, uuid, boolean) to authenticated, service_role;

create function public.remove_community_member(_community uuid, _user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare _owner boolean;
begin
  if not public.can_manage_community(_community) then raise exception 'Sem permissão para remover membros desta comunidade'; end if;
  if exists (select 1 from public.communities c where c.id = _community and c.created_by = _user) then
    raise exception 'Quem criou a comunidade não pode ser removido';
  end if;
  _owner := public.is_staff() or exists (select 1 from public.communities c where c.id = _community and c.created_by = auth.uid());
  delete from public.community_members
    where community_id = _community and user_id = _user and (_owner or role = 'member');
  if not found then raise exception 'Não foi possível remover essa pessoa'; end if;
end;
$$;
revoke execute on function public.remove_community_member(uuid, uuid) from public, anon;
grant execute on function public.remove_community_member(uuid, uuid) to authenticated, service_role;

create or replace function public.delete_message(_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_approved() then raise exception 'Conta não autorizada'; end if;
  update public.messages set content = '', image_url = null, deleted = true, pinned = false
    where id = _id and (author_id = auth.uid() or public.can_manage_community(community_id));
  if not found then raise exception 'Sem permissão para excluir esta mensagem'; end if;
end;
$$;

create or replace function public.set_message_pinned(_id uuid, _pinned boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.messages set pinned = _pinned
    where id = _id and deleted = false and public.can_manage_community(community_id);
  if not found then raise exception 'Sem permissão para fixar mensagens nesta comunidade'; end if;
end;
$$;

create or replace function public.set_community_rules(_id uuid, _rules text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.can_manage_community(_id) then raise exception 'Sem permissão para alterar as regras'; end if;
  update public.communities set rules = left(trim(coalesce(_rules, '')), 2000) where id = _id;
end;
$$;

-- ===== mural (former market): more kinds =====
alter table public.market_listings drop constraint market_listings_kind_check;
alter table public.market_listings add constraint market_listings_kind_check
  check (kind in ('troca', 'venda', 'servico', 'procuro', 'doacao', 'grupo'));

-- ===== events: who is going =====
create table public.event_attendees (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
grant select, insert, delete on public.event_attendees to authenticated;
grant all on public.event_attendees to service_role;
alter table public.event_attendees enable row level security;
create index event_attendees_user_idx on public.event_attendees (user_id);
create policy event_attendees_select on public.event_attendees for select to authenticated using ((select public.is_approved()));
create policy event_attendees_insert on public.event_attendees for insert to authenticated
  with check ((select public.is_approved()) and user_id = (select auth.uid()));
create policy event_attendees_delete on public.event_attendees for delete to authenticated using (user_id = (select auth.uid()));

-- ===== saved posts =====
create table public.post_saves (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
grant select, insert, delete on public.post_saves to authenticated;
grant all on public.post_saves to service_role;
alter table public.post_saves enable row level security;
create index post_saves_post_idx on public.post_saves (post_id);
create policy post_saves_select on public.post_saves for select to authenticated using (user_id = (select auth.uid()));
create policy post_saves_insert on public.post_saves for insert to authenticated
  with check ((select public.is_approved()) and user_id = (select auth.uid()));
create policy post_saves_delete on public.post_saves for delete to authenticated using (user_id = (select auth.uid()));

-- ===== wiki =====
create table public.wiki_entries (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 80),
  category text not null default '' check (char_length(category) <= 40),
  body text not null default '' check (char_length(body) <= 20000),
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, delete on public.wiki_entries to authenticated;
grant update (title, category, body, image_url, updated_at) on public.wiki_entries to authenticated;
grant all on public.wiki_entries to service_role;
alter table public.wiki_entries enable row level security;
create index wiki_entries_author_idx on public.wiki_entries (author_id);
create policy wiki_entries_select on public.wiki_entries for select to authenticated using ((select public.is_approved()));
create policy wiki_entries_insert on public.wiki_entries for insert to authenticated
  with check ((select public.is_approved()) and author_id = (select auth.uid()));
create policy wiki_entries_update on public.wiki_entries for update to authenticated
  using ((select public.is_approved()) and author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));
create policy wiki_entries_delete on public.wiki_entries for delete to authenticated
  using (((select public.is_approved()) and author_id = (select auth.uid())) or (select public.is_staff()));

-- ===== quizzes =====
create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 80),
  description text not null default '' check (char_length(description) <= 300),
  image_url text,
  created_at timestamptz not null default now()
);
grant select, insert, delete on public.quizzes to authenticated;
grant all on public.quizzes to service_role;
alter table public.quizzes enable row level security;
create index quizzes_author_idx on public.quizzes (author_id);
create policy quizzes_select on public.quizzes for select to authenticated using ((select public.is_approved()));
create policy quizzes_insert on public.quizzes for insert to authenticated
  with check ((select public.is_approved()) and author_id = (select auth.uid()));
create policy quizzes_delete on public.quizzes for delete to authenticated
  using (((select public.is_approved()) and author_id = (select auth.uid())) or (select public.is_staff()));

create table public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  position integer not null check (position between 0 and 29),
  text text not null check (char_length(text) between 1 and 200),
  options text[] not null check (cardinality(options) between 2 and 4),
  correct smallint not null,
  unique (quiz_id, position),
  check (correct >= 0 and correct < cardinality(options))
);
-- The right answer is never readable from the browser: only play_quiz() reads it.
grant select (id, quiz_id, position, text, options) on public.quiz_questions to authenticated;
grant insert on public.quiz_questions to authenticated;
grant all on public.quiz_questions to service_role;
alter table public.quiz_questions enable row level security;
create policy quiz_questions_select on public.quiz_questions for select to authenticated using ((select public.is_approved()));
create policy quiz_questions_insert on public.quiz_questions for insert to authenticated
  with check ((select public.is_approved()) and quiz_id in (select q.id from public.quizzes q where q.author_id = (select auth.uid())));

create table public.quiz_plays (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  score integer not null,
  total integer not null,
  created_at timestamptz not null default now()
);
grant select on public.quiz_plays to authenticated;
grant all on public.quiz_plays to service_role;
alter table public.quiz_plays enable row level security;
create index quiz_plays_quiz_idx on public.quiz_plays (quiz_id);
create index quiz_plays_user_idx on public.quiz_plays (user_id);
create policy quiz_plays_select on public.quiz_plays for select to authenticated using ((select public.is_approved()));

create table public.quiz_favorites (
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (quiz_id, user_id)
);
grant select, insert, delete on public.quiz_favorites to authenticated;
grant all on public.quiz_favorites to service_role;
alter table public.quiz_favorites enable row level security;
create index quiz_favorites_user_idx on public.quiz_favorites (user_id);
create policy quiz_favorites_select on public.quiz_favorites for select to authenticated using ((select public.is_approved()));
create policy quiz_favorites_insert on public.quiz_favorites for insert to authenticated
  with check ((select public.is_approved()) and user_id = (select auth.uid()));
create policy quiz_favorites_delete on public.quiz_favorites for delete to authenticated using (user_id = (select auth.uid()));

-- Scores one round on the server and records it; returns the score and the right answers.
create function public.play_quiz(_quiz uuid, _answers integer[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  _right integer[];
  _n integer;
  _score integer := 0;
  i integer;
begin
  if not public.is_approved() then raise exception 'Conta não autorizada'; end if;
  select array_agg(q.correct::integer order by q.position) into _right from public.quiz_questions q where q.quiz_id = _quiz;
  _n := coalesce(array_length(_right, 1), 0);
  if _n = 0 then raise exception 'Quiz não encontrado'; end if;
  if coalesce(array_length(_answers, 1), 0) <> _n then raise exception 'Responda todas as perguntas'; end if;
  for i in 1.._n loop
    if _answers[i] = _right[i] then _score := _score + 1; end if;
  end loop;
  insert into public.quiz_plays (quiz_id, user_id, score, total) values (_quiz, auth.uid(), _score, _n);
  return jsonb_build_object('score', _score, 'total', _n, 'correct', to_jsonb(_right));
end;
$$;
revoke execute on function public.play_quiz(uuid, integer[]) from public, anon;
grant execute on function public.play_quiz(uuid, integer[]) to authenticated, service_role;

-- ===== profile music from YouTube =====
alter table public.profiles
  add column music_youtube_id text check (music_youtube_id ~ '^[A-Za-z0-9_-]{11}$');
alter table public.profiles drop constraint profiles_music_start_check;
alter table public.profiles add constraint profiles_music_start_check check (music_start between 0 and 30000);
grant update (music_youtube_id) on public.profiles to authenticated;