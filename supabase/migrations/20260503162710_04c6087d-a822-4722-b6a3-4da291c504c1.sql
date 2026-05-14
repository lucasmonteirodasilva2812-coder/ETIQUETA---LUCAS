CREATE POLICY "auth insert itens"
ON public.remessa_itens
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);
