CREATE TABLE public.member_medals (
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 medal_id text NOT NULL,
 awarded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id, medal_id),
 CONSTRAINT member_medals_catalog CHECK (medal_id IN ('valeu-natalina-2026'))
);
CREATE INDEX member_medals_awarded_by_idx ON public.member_medals(awarded_by);
REVOKE ALL ON public.member_medals FROM anon, authenticated;
GRANT SELECT ON public.member_medals TO authenticated;
GRANT ALL ON public.member_medals TO service_role;
ALTER TABLE public.member_medals ENABLE ROW LEVEL SECURITY;
CREATE POLICY member_medals_read ON public.member_medals FOR SELECT TO authenticated USING ((select public.is_approved()));