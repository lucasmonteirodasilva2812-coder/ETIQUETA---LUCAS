ALTER TABLE public.remessa_itens ADD COLUMN IF NOT EXISTS qtd_esperada_original numeric;

-- Backfill: para itens existentes, considerar o valor atual como original (não temos histórico anterior)
UPDATE public.remessa_itens SET qtd_esperada_original = qtd_esperada WHERE qtd_esperada_original IS NULL AND qtd_esperada > 0;