
CREATE TABLE public.identificacao_base (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ean text NOT NULL DEFAULT '',
  codigo text NOT NULL DEFAULT '',
  descricao text NOT NULL DEFAULT '',
  msl text NOT NULL DEFAULT '',
  uploaded_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_identificacao_base_codigo ON public.identificacao_base(codigo);
CREATE INDEX idx_identificacao_base_ean ON public.identificacao_base(ean);

ALTER TABLE public.identificacao_base ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth view ident base"
  ON public.identificacao_base FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "admin insert ident base"
  ON public.identificacao_base FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "admin update ident base"
  ON public.identificacao_base FOR UPDATE
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "admin delete ident base"
  ON public.identificacao_base FOR DELETE
  TO authenticated
  USING (public.is_admin(auth.uid()));

CREATE TRIGGER trg_identificacao_base_updated_at
BEFORE UPDATE ON public.identificacao_base
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.identificacao_base_meta (
  id integer PRIMARY KEY DEFAULT 1,
  file_name text,
  uploaded_at timestamptz,
  uploaded_by text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT single_row CHECK (id = 1)
);

INSERT INTO public.identificacao_base_meta (id) VALUES (1) ON CONFLICT DO NOTHING;

ALTER TABLE public.identificacao_base_meta ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth view ident meta"
  ON public.identificacao_base_meta FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "admin update ident meta"
  ON public.identificacao_base_meta FOR UPDATE
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

ALTER PUBLICATION supabase_realtime ADD TABLE public.identificacao_base;
ALTER PUBLICATION supabase_realtime ADD TABLE public.identificacao_base_meta;
