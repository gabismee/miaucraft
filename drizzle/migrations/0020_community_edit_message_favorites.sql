create or replace function public.update_community(_id uuid, _name text, _topic text, _description text, _rules text, _image_url text, _server text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if not public.can_manage_community(_id) then raise exception 'Sem permissão para editar esta comunidade'; end if;
  if char_length(trim(coalesce(_name, ''))) not between 2 and 40 then raise exception 'O nome precisa ter de 2 a 40 letras'; end if;
  if char_length(trim(coalesce(_topic, ''))) not between 2 and 60 then raise exception 'O assunto precisa ter de 2 a 60 letras'; end if;
  if _server not in ('smiaup', 'cmiaup', 'ambos') then raise exception 'Servidor inválido'; end if;
  update public.communities set
    name = trim(_name),
    topic = trim(_topic),
    description = left(trim(coalesce(_description, '')), 300),
    rules = left(trim(coalesce(_rules, '')), 2000),
    image_url = nullif(trim(coalesce(_image_url, '')), ''),
    server = _server
  where id = _id;
  if not found then raise exception 'Comunidade não encontrada'; end if;
end;
$$;
revoke execute on function public.update_community(uuid, text, text, text, text, text, text) from public, anon;
grant execute on function public.update_community(uuid, text, text, text, text, text, text) to authenticated, service_role;

create table public.message_favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  message_id uuid not null references public.messages(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, message_id)
);
create index message_favorites_message_idx on public.message_favorites (message_id);
grant select, insert, delete on public.message_favorites to authenticated;
grant all on public.message_favorites to service_role;
alter table public.message_favorites enable row level security;
create policy "message_favorites_select" on public.message_favorites for select to authenticated
  using (user_id = (select auth.uid()));
create policy "message_favorites_insert" on public.message_favorites for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_approved()));
create policy "message_favorites_delete" on public.message_favorites for delete to authenticated
  using (user_id = (select auth.uid()));