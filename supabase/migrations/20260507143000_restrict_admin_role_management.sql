DROP POLICY IF EXISTS "admin manages user/conferente roles insert" ON public.user_roles;
DROP POLICY IF EXISTS "admin manages user/conferente roles delete" ON public.user_roles;
DROP POLICY IF EXISTS "admin update any profile" ON public.profiles;

CREATE POLICY "admin manages user/conferente roles insert"
ON public.user_roles FOR INSERT TO authenticated
WITH CHECK (
  (
    public.has_role(auth.uid(), 'master'::app_role)
    AND role IN ('user'::app_role, 'conferente'::app_role, 'admin'::app_role, 'master'::app_role)
  )
  OR (
    public.has_role(auth.uid(), 'admin'::app_role)
    AND role IN ('user'::app_role, 'conferente'::app_role)
  )
);

CREATE POLICY "admin manages user/conferente roles delete"
ON public.user_roles FOR DELETE TO authenticated
USING (
  (
    public.has_role(auth.uid(), 'master'::app_role)
    AND role IN ('user'::app_role, 'conferente'::app_role, 'admin'::app_role, 'master'::app_role)
  )
  OR (
    public.has_role(auth.uid(), 'admin'::app_role)
    AND role IN ('user'::app_role, 'conferente'::app_role)
  )
);

CREATE POLICY "admin update allowed profiles"
ON public.profiles FOR UPDATE TO authenticated
USING (
  public.has_role(auth.uid(), 'master'::app_role)
  OR (
    public.has_role(auth.uid(), 'admin'::app_role)
    AND NOT public.has_role(user_id, 'master'::app_role)
  )
)
WITH CHECK (
  public.has_role(auth.uid(), 'master'::app_role)
  OR (
    public.has_role(auth.uid(), 'admin'::app_role)
    AND NOT public.has_role(user_id, 'master'::app_role)
  )
);
