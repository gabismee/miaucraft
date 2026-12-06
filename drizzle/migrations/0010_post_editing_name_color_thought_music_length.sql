alter table public.profiles
  add column name_color text check (name_color ~ '^#[0-9a-fA-F]{6}$'),
  add column thought text not null default '' check (char_length(thought) <= 60),
  add column music_length smallint not null default 30 check (music_length between 5 and 30);
grant update (name_color, thought, music_length) on public.profiles to authenticated;

alter table public.posts add column edited_at timestamptz;

create or replace function public.posts_mark_edited()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.content is distinct from old.content then
    new.edited_at := now();
  else
    new.edited_at := old.edited_at;
  end if;
  return new;
end;
$$;
create trigger posts_mark_edited before update on public.posts
  for each row execute function public.posts_mark_edited();