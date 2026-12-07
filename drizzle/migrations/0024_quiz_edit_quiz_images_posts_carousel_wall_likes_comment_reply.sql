-- ===== quiz: imagem por pergunta + editar quiz =====
alter table public.quiz_questions add column image_url text;

-- Permitir o autor editar o quiz e suas perguntas.
alter table public.quizzes
  add policy quizzes_update on public.quizzes for update to authenticated
    using ((select public.is_approved()) and author_id = (select auth.uid()))
    with check (author_id = (select auth.uid()));

create policy quiz_questions_update on public.quiz_questions for update to authenticated
  using ((select public.is_approved()) and quiz_id in (select q.id from public.quizzes q where q.author_id = (select auth.uid())))
  with check (quiz_id in (select q.id from public.quizzes q where q.author_id = (select auth.uid())));

create policy quiz_questions_delete on public.quiz_questions for delete to authenticated
  using ((select public.is_approved()) and quiz_id in (select q.id from public.quizzes q where q.author_id = (select auth.uid())));

grant update (title, description, image_url) on public.quizzes to authenticated;
grant update (quiz_id, position, text, options, correct, image_url) on public.quiz_questions to authenticated;
grant delete on public.quiz_questions to authenticated;

-- Guardar as respostas que cada pessoa marcou, para poder recalcular a pontuação
-- quando o criador altera as respostas certas depois.
alter table public.quiz_plays add column answers integer[];

-- Recalcula a pontuação de todas as jogadas de um quiz com base nas respostas
-- certas atuais e nas respostas que cada pessoa marcou.
create or replace function public.recalc_quiz_plays(_quiz uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  _right integer[];
  rec record;
begin
  if not public.is_approved() then raise exception 'Conta não autorizada'; end if;

  select array_agg(q.correct::integer order by q.position) into _right
    from public.quiz_questions q where q.quiz_id = _quiz;

  if coalesce(array_length(_right, 1), 0) = 0 then return; end if;

  for rec in
    select id, coalesce(answers, '{}'::integer[]) as answers from public.quiz_plays where quiz_id = _quiz
  loop
    declare
      _score integer := 0;
      i integer;
      _n integer := coalesce(array_length(_right, 1), 0);
      _ans integer[] := rec.answers;
    begin
      for i in 1.._n loop
        if i <= coalesce(array_length(_ans, 1), 0) and _ans[i] = _right[i] then
          _score := _score + 1;
        end if;
      end loop;
      update public.quiz_plays set score = _score where id = rec.id;
    end;
  end loop;
end;
$$;

revoke execute on function public.recalc_quiz_plays(uuid) from public, anon;
grant execute on function public.recalc_quiz_plays(uuid) to authenticated, service_role;

-- ===== posts: carrossel de até 10 imagens =====
create table public.post_images (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  image_url text not null,
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index post_images_post_idx on public.post_images (post_id, position);
alter table public.post_images enable row level security;
create policy post_images_select on public.post_images for select to authenticated using ((select public.is_approved()));
create policy post_images_insert on public.post_images for insert to authenticated
  with check ((select public.is_approved()) and post_id in (select p.id from public.posts p where p.author_id = (select auth.uid())));
create policy post_images_delete on public.post_images for delete to authenticated
  using ((select public.is_approved()) and post_id in (select p.id from public.posts p where p.author_id = (select auth.uid())));
grant select, insert, delete on public.post_images to authenticated;
grant all on public.post_images to service_role;

-- ===== posts e wiki: responder comentário de alguém =====
alter table public.content_comments add column reply_to uuid references public.content_comments(id) on delete cascade;
create index content_comments_reply_idx on public.content_comments (reply_to);

-- ===== perfil: curtir recado do mural =====
create table public.wall_message_likes (
  wall_message_id uuid not null references public.wall_messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (wall_message_id, user_id)
);
alter table public.wall_message_likes enable row level security;
create policy wall_message_likes_select on public.wall_message_likes for select to authenticated using ((select public.is_approved()));
create policy wall_message_likes_insert on public.wall_message_likes for insert to authenticated
  with check ((select public.is_approved()) and user_id = (select auth.uid()));
create policy wall_message_likes_delete on public.wall_message_likes for delete to authenticated
  using (user_id = (select auth.uid()));
grant select, insert, delete on public.wall_message_likes to authenticated;
grant all on public.wall_message_likes to service_role;
