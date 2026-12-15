alter table public.profiles
  add column avatar_frame text;

alter table public.profiles
  add constraint profiles_avatar_frame_check
  check (avatar_frame is null or avatar_frame in ('vermelha', 'verde'));

comment on column public.profiles.avatar_frame is 'Optional avatar frame id: vermelha or verde; null = no frame';

grant update (avatar_frame) on public.profiles to authenticated;