ALTER TABLE public.post_comments ADD COLUMN audio_url text, ADD COLUMN audio_seconds integer;
ALTER TABLE public.content_comments ADD COLUMN audio_url text, ADD COLUMN audio_seconds integer;
ALTER TABLE public.content_comments DROP CONSTRAINT content_comments_content_check;
ALTER TABLE public.content_comments ADD CONSTRAINT content_comments_content_check CHECK (char_length(btrim(content)) <= 1000 AND (char_length(btrim(content)) >= 1 OR audio_url IS NOT NULL));
ALTER TABLE public.post_comments ADD CONSTRAINT post_comments_content_check CHECK (char_length(btrim(content)) <= 1000 AND (char_length(btrim(content)) >= 1 OR audio_url IS NOT NULL)) NOT VALID;
ALTER TABLE public.post_comments ADD CONSTRAINT post_comments_audio_pair CHECK ((audio_url IS NULL) = (audio_seconds IS NULL)), ADD CONSTRAINT post_comments_audio_length CHECK (audio_seconds IS NULL OR audio_seconds BETWEEN 1 AND 120), ADD CONSTRAINT post_comments_audio_own_file CHECK (audio_url IS NULL OR (length(audio_url) <= 200 AND audio_url ~ ('^' || author_id::text || '/[A-Za-z0-9-]+\.[a-z0-9]+$')));
ALTER TABLE public.content_comments ADD CONSTRAINT content_comments_audio_pair CHECK ((audio_url IS NULL) = (audio_seconds IS NULL)), ADD CONSTRAINT content_comments_audio_length CHECK (audio_seconds IS NULL OR audio_seconds BETWEEN 1 AND 120), ADD CONSTRAINT content_comments_audio_own_file CHECK (audio_url IS NULL OR (length(audio_url) <= 200 AND audio_url ~ ('^' || author_id::text || '/[A-Za-z0-9-]+\.[a-z0-9]+$')));
REVOKE UPDATE ON public.content_comments FROM authenticated, anon;
GRANT UPDATE(content) ON public.content_comments TO authenticated;
