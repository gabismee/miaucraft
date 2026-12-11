ALTER TABLE public.messages
  ADD COLUMN audio_url text,
  ADD COLUMN audio_seconds integer;

ALTER TABLE public.messages
  ADD CONSTRAINT messages_audio_pair CHECK ((audio_url IS NULL) = (audio_seconds IS NULL)),
  ADD CONSTRAINT messages_audio_length CHECK (audio_seconds IS NULL OR audio_seconds BETWEEN 1 AND 120),
  ADD CONSTRAINT messages_audio_own_file CHECK (
    audio_url IS NULL OR (length(audio_url) <= 200 AND audio_url ~ ('^' || author_id::text || '/[A-Za-z0-9-]+\.[a-z0-9]+$'))
  );