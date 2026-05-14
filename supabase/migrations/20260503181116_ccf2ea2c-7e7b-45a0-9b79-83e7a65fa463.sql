CREATE TABLE public.etiquetas_historico (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  etiqueta_id TEXT NOT NULL,
  codigo TEXT NOT NULL,
  descricao TEXT,
  quantidade NUMERIC NOT NULL DEFAULT 0,
  processo TEXT,
  msl TEXT,
  usuario_id UUID,
  usuario_email TEXT,
  impresso_em TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.etiquetas_historico ENABLE ROW LEVEL SECURITY;

-- Apenas master pode ler o histórico
CREATE POLICY "master view etiquetas historico"
ON public.etiquetas_historico
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'master'::app_role));

-- Qualquer usuário autenticado pode inserir o seu próprio registro de impressão
CREATE POLICY "auth insert etiquetas historico"
ON public.etiquetas_historico
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() IS NOT NULL AND (usuario_id IS NULL OR usuario_id = auth.uid()));

-- Apenas master pode remover registros
CREATE POLICY "master delete etiquetas historico"
ON public.etiquetas_historico
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'master'::app_role));

CREATE INDEX idx_etiquetas_historico_impresso_em ON public.etiquetas_historico (impresso_em DESC);
CREATE INDEX idx_etiquetas_historico_codigo ON public.etiquetas_historico (codigo);
CREATE INDEX idx_etiquetas_historico_usuario_id ON public.etiquetas_historico (usuario_id);