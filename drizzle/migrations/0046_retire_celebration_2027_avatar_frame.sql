UPDATE public.profiles SET avatar_frame = NULL WHERE avatar_frame = 'celebracao-2027';
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_avatar_frame_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_avatar_frame_check CHECK (avatar_frame IS NULL OR avatar_frame IN ('guirlanda-natal-1'));