ALTER TABLE public.etiquetas_historico
ADD COLUMN IF NOT EXISTS dt_venc DATE;

CREATE INDEX IF NOT EXISTS idx_etiquetas_historico_dt_venc
ON public.etiquetas_historico (dt_venc);