alter table public.quiz_questions add column if not exists image_url text;
alter table public.quiz_plays add column if not exists answers integer[];
create or replace function public.get_quiz_edit(_quiz uuid) returns jsonb language plpgsql security definer set search_path = public as $$
begin
 if not public.is_approved() or not exists(select 1 from public.quizzes where id=_quiz and author_id=auth.uid()) then raise exception 'Só quem criou pode editar este quiz.'; end if;
 return (select jsonb_build_object('id',q.id,'title',q.title,'description',q.description,'image_url',q.image_url,'questions',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'text',x.text,'options',x.options,'correct',x.correct,'image_url',x.image_url) order by x.position) from public.quiz_questions x where x.quiz_id=q.id),'[]'::jsonb)) from public.quizzes q where q.id=_quiz);
end; $$;
create or replace function public.save_quiz_edit(_quiz uuid,_title text,_description text,_image_url text,_questions jsonb) returns void language plpgsql security definer set search_path = public as $$
declare item jsonb; pos integer:=0; opts text[];
begin
 perform 1 from public.quizzes where id=_quiz and author_id=auth.uid() for update;
 if not found or not public.is_approved() then raise exception 'Só quem criou pode editar este quiz.'; end if;
 if char_length(trim(_title)) not between 2 and 80 or char_length(_description)>300 then raise exception 'Confira o nome e a descrição do quiz.'; end if;
 if jsonb_typeof(_questions) <> 'array' or jsonb_array_length(_questions) not between 1 and 30 then raise exception 'O quiz precisa de 1 a 30 perguntas.'; end if;
 for item in select value from jsonb_array_elements(_questions) loop
 select array_agg(value) into opts from jsonb_array_elements_text(item->'options');
 if char_length(trim(item->>'text')) not between 1 and 200 or coalesce(array_length(opts,1),0) not between 2 and 4 or exists(select 1 from unnest(opts) o where char_length(trim(o)) not between 1 and 80) or (item->>'correct')::integer not between 0 and array_length(opts,1)-1 then raise exception 'Confira as perguntas e respostas.'; end if;
 end loop;
 update public.quizzes set title=trim(_title),description=_description,image_url=_image_url where id=_quiz;
 delete from public.quiz_questions where quiz_id=_quiz;
 for item in select value from jsonb_array_elements(_questions) loop
 select array_agg(value) into opts from jsonb_array_elements_text(item->'options');
 insert into public.quiz_questions(quiz_id,position,text,options,correct,image_url) values(_quiz,pos,trim(item->>'text'),opts,(item->>'correct')::smallint,item->>'image_url'); pos:=pos+1;
 end loop;
 update public.quiz_plays p set total=pos, score=(select count(*) from public.quiz_questions x where x.quiz_id=_quiz and p.answers[x.position+1]=x.correct) where p.quiz_id=_quiz and p.answers is not null;
end; $$;
revoke execute on function public.get_quiz_edit(uuid), public.save_quiz_edit(uuid,text,text,text,jsonb) from public,anon;
grant execute on function public.get_quiz_edit(uuid), public.save_quiz_edit(uuid,text,text,text,jsonb) to authenticated,service_role;
revoke select on public.quiz_questions from authenticated,anon;
revoke select(correct) on public.quiz_questions from authenticated,anon;
grant select(id,quiz_id,position,text,options,image_url) on public.quiz_questions to authenticated;
grant insert(image_url) on public.quiz_questions to authenticated;