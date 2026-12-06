ALTER TABLE public.profiles
  ADD COLUMN name_color_2 text CHECK (name_color_2 ~ '^#[0-9a-fA-F]{6}$'),
  ADD COLUMN name_font text CHECK (name_font IN ('elegante', 'manuscrita', 'codigo', 'pixel'));
COMMENT ON COLUMN public.profiles.name_color_2 IS 'Second colour of the name gradient; null = solid name colour';
COMMENT ON COLUMN public.profiles.name_font IS 'Font id of the member name; null = site default';