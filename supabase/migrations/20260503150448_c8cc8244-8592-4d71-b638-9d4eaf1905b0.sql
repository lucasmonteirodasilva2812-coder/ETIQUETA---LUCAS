
DROP POLICY IF EXISTS "admin assigns user role" ON public.user_roles;

CREATE POLICY "admin manages user/conferente roles insert"
ON public.user_roles FOR INSERT TO authenticated
WITH CHECK (is_admin(auth.uid()) AND role IN ('user'::app_role, 'conferente'::app_role, 'admin'::app_role));

CREATE POLICY "admin manages user/conferente roles delete"
ON public.user_roles FOR DELETE TO authenticated
USING (is_admin(auth.uid()) AND role IN ('user'::app_role, 'conferente'::app_role, 'admin'::app_role));
