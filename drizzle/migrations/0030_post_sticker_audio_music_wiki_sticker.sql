ALTER TABLE public.posts
  ADD COLUMN sticker_id uuid REFERENCES public.stickers(id) ON DELETE SET NULL,
  ADD COLUMN audio_url text,
  ADD COLUMN audio_seconds integer,
  ADD COLUMN music_track_id bigint,
  ADD COLUMN music_title text,
  ADD COLUMN music_artist text,
  ADD COLUMN music_preview_url text,
  ADD COLUMN music_artwork_url text,
  ADD COLUMN music_youtube_id text,
  ADD COLUMN music_start smallint NOT NULL DEFAULT 0,
  ADD COLUMN music_length smallint NOT NULL DEFAULT 30;

ALTER TABLE public.posts
  ADD CONSTRAINT posts_audio_pair CHECK ((audio_url IS NULL) = (audio_seconds IS NULL)),
  ADD CONSTRAINT posts_audio_length CHECK (audio_seconds IS NULL OR audio_seconds BETWEEN 1 AND 120),
  ADD CONSTRAINT posts_audio_own_file CHECK (
    audio_url IS NULL OR (length(audio_url) <= 200 AND audio_url ~ ('^' || author_id::text || '/[A-Za-z0-9-]+\.[a-z0-9]+$'))
  ),
  ADD CONSTRAINT posts_music_title_check CHECK (char_length(music_title) <= 200),
  ADD CONSTRAINT posts_music_artist_check CHECK (char_length(music_artist) <= 200),
  ADD CONSTRAINT posts_music_preview_url_check CHECK (music_preview_url ~ '^https://[a-z0-9.-]+\.(apple\.com|mzstatic\.com)/' AND char_length(music_preview_url) <= 600),
  ADD CONSTRAINT posts_music_artwork_url_check CHECK (music_artwork_url ~ '^https://[a-z0-9.-]+\.(apple\.com|mzstatic\.com)/' AND char_length(music_artwork_url) <= 600),
  ADD CONSTRAINT posts_music_youtube_id_check CHECK (music_youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  ADD CONSTRAINT posts_music_start_check CHECK (music_start >= 0 AND music_start <= 30000),
  ADD CONSTRAINT posts_music_length_check CHECK (music_length >= 5 AND music_length <= 30);

ALTER TABLE public.wiki_entries
  ADD COLUMN sticker_id uuid REFERENCES public.stickers(id) ON DELETE SET NULL;

CREATE INDEX posts_sticker_id_idx ON public.posts (sticker_id) WHERE sticker_id IS NOT NULL;
CREATE INDEX wiki_entries_sticker_id_idx ON public.wiki_entries (sticker_id) WHERE sticker_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.content_check_sticker()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
begin
  if new.sticker_id is not null
     and (tg_op = 'INSERT' or new.sticker_id is distinct from old.sticker_id)
     and not exists (
       select 1 from public.sticker_saves s where s.sticker_id = new.sticker_id and s.user_id = new.author_id
     ) then
    raise exception 'Salve o sticker antes de usar.';
  end if;
  return new;
end $$;
REVOKE EXECUTE ON FUNCTION public.content_check_sticker() FROM public, anon, authenticated;

CREATE TRIGGER posts_check_sticker BEFORE INSERT OR UPDATE ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.content_check_sticker();
CREATE TRIGGER wiki_entries_check_sticker BEFORE INSERT OR UPDATE ON public.wiki_entries
  FOR EACH ROW EXECUTE FUNCTION public.content_check_sticker();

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
  end if;
  return new;
end;
$function$;