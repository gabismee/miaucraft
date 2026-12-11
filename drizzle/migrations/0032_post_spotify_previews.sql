ALTER TABLE public.posts
  ADD COLUMN music_spotify_id text;

ALTER TABLE public.posts
  ADD CONSTRAINT posts_music_spotify_id_check
  CHECK (music_spotify_id IS NULL OR music_spotify_id ~ '^[A-Za-z0-9]{22}$');

CREATE INDEX posts_music_spotify_id_idx ON public.posts (music_spotify_id) WHERE music_spotify_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.posts_check_repost()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
begin
  if new.repost_of is not null then
    if not exists (select 1 from public.posts p where p.id = new.repost_of and p.repost_of is null) then
      raise exception 'Só é possível republicar uma publicação original';
    end if;
    new.content := '';
    new.image_url := null;
    new.sticker_id := null;
    new.audio_url := null;
    new.audio_seconds := null;
    new.music_track_id := null;
    new.music_title := null;
    new.music_artist := null;
    new.music_preview_url := null;
    new.music_artwork_url := null;
    new.music_youtube_id := null;
    new.music_spotify_id := null;
  end if;
  return new;
end;
$function$;