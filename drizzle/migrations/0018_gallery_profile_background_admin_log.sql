-- Profile background image
alter table public.profiles add column background_image_url text;
alter table public.profiles add constraint profiles_background_image_own
  check (background_image_url is null or background_image_url like id::text || '/%');
grant update (background_image_url) on public.profiles to authenticated;

-- Gallery
create table public.gallery_images (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  image_url text not null,
  caption text not null default '' check (char_length(caption) <= 300),
  created_at timestamptz not null default now()
);
create index gallery_images_created_idx on public.gallery_images (created_at desc);
create index gallery_images_author_idx on public.gallery_images (author_id);
grant select, insert, delete on public.gallery_images to authenticated;
grant all on public.gallery_images to service_role;
alter table public.gallery_images enable row level security;
create policy gallery_images_select on public.gallery_images for select to authenticated
  using ((select public.is_approved()));
create policy gallery_images_insert on public.gallery_images for insert to authenticated
  with check ((select public.is_approved()) and author_id = (select auth.uid())
    and image_url like (select auth.uid())::text || '/%');
create policy gallery_images_delete on public.gallery_images for delete to authenticated
  using (((select public.is_approved()) and author_id = (select auth.uid())) or (select public.is_staff()));

create table public.gallery_likes (
  image_id uuid not null references public.gallery_images(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (image_id, user_id)
);
create index gallery_likes_user_idx on public.gallery_likes (user_id);
grant select, insert, delete on public.gallery_likes to authenticated;
grant all on public.gallery_likes to service_role;
alter table public.gallery_likes enable row level security;
create policy gallery_likes_select on public.gallery_likes for select to authenticated
  using ((select public.is_approved()));
create policy gallery_likes_insert on public.gallery_likes for insert to authenticated
  with check ((select public.is_approved()) and user_id = (select auth.uid()));
create policy gallery_likes_delete on public.gallery_likes for delete to authenticated
  using (user_id = (select auth.uid()));

create table public.gallery_comments (
  id uuid primary key default gen_random_uuid(),
  image_id uuid not null references public.gallery_images(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(btrim(content)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index gallery_comments_image_idx on public.gallery_comments (image_id, created_at);
create index gallery_comments_author_idx on public.gallery_comments (author_id);
grant select, insert, delete on public.gallery_comments to authenticated;
grant all on public.gallery_comments to service_role;
alter table public.gallery_comments enable row level security;
create policy gallery_comments_select on public.gallery_comments for select to authenticated
  using ((select public.is_approved()));
create policy gallery_comments_insert on public.gallery_comments for insert to authenticated
  with check ((select public.is_approved()) and author_id = (select auth.uid()));
create policy gallery_comments_delete on public.gallery_comments for delete to authenticated
  using (((select public.is_approved()) and author_id = (select auth.uid())) or (select public.is_staff()));

-- Administration log: written only by the database
create table public.admin_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_name text not null default '',
  action text not null,
  target text not null default '',
  detail text not null default '',
  created_at timestamptz not null default now()
);
create index admin_log_created_idx on public.admin_log (created_at desc);
create index admin_log_actor_idx on public.admin_log (actor_id);
grant select on public.admin_log to authenticated;
grant all on public.admin_log to service_role;
alter table public.admin_log enable row level security;
create policy admin_log_select_staff on public.admin_log for select to authenticated
  using ((select public.is_staff()));

create or replace function public.write_admin_log(_action text, _target text, _detail text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.admin_log (actor_id, actor_name, action, target, detail)
  values (auth.uid(), coalesce((select display_name from public.profiles where id = auth.uid()), ''),
          _action, left(coalesce(_target, ''), 120), left(coalesce(_detail, ''), 200));
end $$;
revoke execute on function public.write_admin_log(text, text, text) from public, anon, authenticated;

create or replace function public.log_member_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status and auth.uid() is distinct from new.id then
    perform public.write_admin_log('member_' || new.status, new.display_name, old.status);
  end if;
  return new;
end $$;
revoke execute on function public.log_member_status() from public, anon, authenticated;
create trigger profiles_log_status after update of status on public.profiles
  for each row execute function public.log_member_status();

create or replace function public.admin_set_role(_user uuid, _role app_role)
returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  if not public.is_admin() then raise exception 'Apenas administradores'; end if;
  if _user = auth.uid() then raise exception 'Você não pode alterar o próprio cargo'; end if;
  delete from public.user_roles where user_id = _user;
  if _role <> 'user' then
    insert into public.user_roles (user_id, role) values (_user, _role);
  end if;
  perform public.write_admin_log('role_' || _role::text,
    (select display_name from public.profiles where id = _user), '');
end;
$function$;

-- Someone removed content that is not theirs (not counting rows removed together with their parent).
create or replace function public.log_content_delete() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  j jsonb := to_jsonb(old);
  owner uuid := coalesce(j->>'author_id', j->>'created_by')::uuid;
begin
  if pg_trigger_depth() > 1 or auth.uid() is null or owner is not distinct from auth.uid() then return old; end if;
  perform public.write_admin_log('delete_' || tg_argv[0],
    (select display_name from public.profiles where id = owner),
    coalesce(j->>'title', j->>'name', j->>'content', j->>'body', j->>'caption', ''));
  return old;
end $$;
revoke execute on function public.log_content_delete() from public, anon, authenticated;

create trigger posts_log_delete after delete on public.posts for each row execute function public.log_content_delete('post');
create trigger post_comments_log_delete after delete on public.post_comments for each row execute function public.log_content_delete('comment');
create trigger content_comments_log_delete after delete on public.content_comments for each row execute function public.log_content_delete('comment');
create trigger wall_messages_log_delete after delete on public.wall_messages for each row execute function public.log_content_delete('wall');
create trigger forum_topics_log_delete after delete on public.forum_topics for each row execute function public.log_content_delete('topic');
create trigger forum_replies_log_delete after delete on public.forum_replies for each row execute function public.log_content_delete('reply');
create trigger market_listings_log_delete after delete on public.market_listings for each row execute function public.log_content_delete('listing');
create trigger quizzes_log_delete after delete on public.quizzes for each row execute function public.log_content_delete('quiz');
create trigger wiki_entries_log_delete after delete on public.wiki_entries for each row execute function public.log_content_delete('wiki');
create trigger communities_log_delete after delete on public.communities for each row execute function public.log_content_delete('community');
create trigger gallery_images_log_delete after delete on public.gallery_images for each row execute function public.log_content_delete('gallery');
create trigger gallery_comments_log_delete after delete on public.gallery_comments for each row execute function public.log_content_delete('comment');

create or replace function public.log_message_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.deleted and not old.deleted and auth.uid() is distinct from old.author_id then
    perform public.write_admin_log('delete_message',
      (select display_name from public.profiles where id = old.author_id), old.content);
  end if;
  return new;
end $$;
revoke execute on function public.log_message_delete() from public, anon, authenticated;
create trigger messages_log_delete after update of deleted on public.messages
  for each row execute function public.log_message_delete();

-- Reports, support, announcements and events: staff-only actions
create or replace function public.log_staff_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  j jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
  kind text := tg_argv[0];
  verb text := case tg_op when 'INSERT' then 'created' when 'UPDATE' then 'updated' else 'deleted' end;
begin
  if pg_trigger_depth() > 1 then return null; end if;
  if tg_op = 'UPDATE' and kind = 'report' and (to_jsonb(old)->>'status') is not distinct from (j->>'status') then return null; end if;
  perform public.write_admin_log(kind || '_' || verb,
    coalesce(j->>'title', j->>'content', j->>'reason', ''),
    case when tg_op = 'UPDATE' then coalesce(j->>'status', '') else '' end);
  return null;
end $$;
revoke execute on function public.log_staff_row() from public, anon, authenticated;

create trigger message_reports_log after update or delete on public.message_reports for each row execute function public.log_staff_row('report');
create trigger support_tickets_log after update or delete on public.support_tickets for each row execute function public.log_staff_row('ticket');
create trigger announcements_log after insert or delete on public.announcements for each row execute function public.log_staff_row('announcement');
create trigger events_log after insert or update or delete on public.events for each row execute function public.log_staff_row('event');