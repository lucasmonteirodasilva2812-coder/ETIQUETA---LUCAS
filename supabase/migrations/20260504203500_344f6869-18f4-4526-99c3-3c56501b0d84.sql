DELETE FROM public.etiquetas_historico a
USING public.etiquetas_historico b
WHERE a.etiqueta_id = b.etiqueta_id
  AND a.impresso_em > b.impresso_em;

DELETE FROM public.etiquetas_historico a
USING public.etiquetas_historico b
WHERE a.etiqueta_id = b.etiqueta_id
  AND a.impresso_em = b.impresso_em
  AND a.id > b.id;

CREATE UNIQUE INDEX IF NOT EXISTS etiquetas_historico_etiqueta_id_unique ON public.etiquetas_historico (etiqueta_id);