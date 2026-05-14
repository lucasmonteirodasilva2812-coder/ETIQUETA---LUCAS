DROP POLICY IF EXISTS "master view etiquetas historico" ON public.etiquetas_historico;
CREATE POLICY "auth view etiquetas historico"
ON public.etiquetas_historico
FOR SELECT
TO authenticated
USING (true);