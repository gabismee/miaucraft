ALTER TABLE public.profiles DROP CONSTRAINT profiles_avatar_frame_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_avatar_frame_check CHECK (avatar_frame IS NULL OR avatar_frame IN ('guirlanda-natal-1', 'ano-novo'));
COMMENT ON COLUMN public.profiles.avatar_frame IS 'Optional avatar frame: guirlanda-natal-1 or ano-novo; null = no frame. Previous vermelha and verde choices retired.';