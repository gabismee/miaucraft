ALTER TABLE public.profiles DROP CONSTRAINT profiles_avatar_frame_check;
UPDATE public.profiles SET avatar_frame = NULL WHERE avatar_frame IN ('vermelha', 'verde');
ALTER TABLE public.profiles ADD CONSTRAINT profiles_avatar_frame_check CHECK (avatar_frame IS NULL OR avatar_frame = 'guirlanda-natal-1');
COMMENT ON COLUMN public.profiles.avatar_frame IS 'Optional avatar frame: guirlanda-natal-1; null = no frame. Previous vermelha and verde choices retired.';