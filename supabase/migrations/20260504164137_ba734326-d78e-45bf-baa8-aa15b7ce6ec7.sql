
-- Profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE,
  display_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Profiles viewable by everyone" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Presentations
CREATE TYPE public.share_access AS ENUM ('none', 'view', 'edit');

CREATE TABLE public.presentations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL,
  title TEXT NOT NULL DEFAULT 'Без назви',
  theme JSONB NOT NULL DEFAULT '{"primary":"#6366f1","background":"#ffffff","text":"#0f172a","font":"Inter"}'::jsonb,
  share_token TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(16), 'hex'),
  public_access share_access NOT NULL DEFAULT 'none',
  thumbnail TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.presentations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner full access presentations"
  ON public.presentations FOR ALL
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Public can view shared presentations"
  ON public.presentations FOR SELECT
  USING (public_access IN ('view','edit'));

CREATE POLICY "Public can edit shared presentations"
  ON public.presentations FOR UPDATE
  USING (public_access = 'edit');

-- Slides
CREATE TABLE public.slides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  presentation_id UUID NOT NULL REFERENCES public.presentations(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  background JSONB NOT NULL DEFAULT '{"type":"color","value":"#ffffff"}'::jsonb,
  objects JSONB NOT NULL DEFAULT '[]'::jsonb,
  transition JSONB NOT NULL DEFAULT '{"type":"none","duration":500}'::jsonb,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.slides ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_slides_presentation ON public.slides(presentation_id, position);

CREATE POLICY "Owner full access slides"
  ON public.slides FOR ALL
  USING (EXISTS (SELECT 1 FROM public.presentations p WHERE p.id = slides.presentation_id AND p.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.presentations p WHERE p.id = slides.presentation_id AND p.owner_id = auth.uid()));

CREATE POLICY "Public view slides of shared presentations"
  ON public.slides FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.presentations p WHERE p.id = slides.presentation_id AND p.public_access IN ('view','edit')));

CREATE POLICY "Public edit slides of shared editable presentations"
  ON public.slides FOR UPDATE
  USING (EXISTS (SELECT 1 FROM public.presentations p WHERE p.id = slides.presentation_id AND p.public_access = 'edit'));

CREATE POLICY "Public insert slides if editable"
  ON public.slides FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM public.presentations p WHERE p.id = slides.presentation_id AND p.public_access = 'edit'));

CREATE POLICY "Public delete slides if editable"
  ON public.slides FOR DELETE
  USING (EXISTS (SELECT 1 FROM public.presentations p WHERE p.id = slides.presentation_id AND p.public_access = 'edit'));

-- Updated at trigger
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_presentations_updated BEFORE UPDATE ON public.presentations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_slides_updated BEFORE UPDATE ON public.slides
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Auto profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, display_name, avatar_url)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1)), NEW.raw_user_meta_data->>'avatar_url');
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Realtime
ALTER TABLE public.presentations REPLICA IDENTITY FULL;
ALTER TABLE public.slides REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.presentations;
ALTER PUBLICATION supabase_realtime ADD TABLE public.slides;
