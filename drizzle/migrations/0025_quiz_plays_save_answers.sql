-- Gravar as respostas marcadas em cada jogada, para que a pontuação possa ser
-- recalculada quando o criador alterar as respostas certas depois.
create or replace function public.play_quiz(_quiz uuid, _answers integer[]) returns jsonb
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
  insert into public.quiz_plays (quiz_id, user_id, score, total, answers) values (_quiz, auth.uid(), _score, _n, _answers);
  return jsonb_build_object('score', _score, 'total', _n, 'correct', to_jsonb(_right));
end;
$$;

revoke execute on function public.play_quiz(uuid, integer[]) from public, anon;
grant execute on function public.play_quiz(uuid, integer[]) to authenticated, service_role;
