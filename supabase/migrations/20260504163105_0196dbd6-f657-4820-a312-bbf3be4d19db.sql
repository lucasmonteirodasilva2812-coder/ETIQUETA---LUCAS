
-- 1) Garantir trigger para criar profile/role automaticamente em novos usuários
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2) Backfill: criar profiles e roles para usuários existentes que não tenham
INSERT INTO public.profiles (user_id, email, display_name)
SELECT u.id, u.email, COALESCE(u.raw_user_meta_data->>'display_name', u.email)
FROM auth.users u
LEFT JOIN public.profiles p ON p.user_id = u.id
WHERE p.id IS NULL;

INSERT INTO public.user_roles (user_id, role)
SELECT u.id, 'user'::app_role
FROM auth.users u
LEFT JOIN public.user_roles r ON r.user_id = u.id
WHERE r.id IS NULL;

-- 3) Permitir que todos os usuários autenticados cadastrem/alterem itens da base
DROP POLICY IF EXISTS "admin insert ident base" ON public.identificacao_base;
DROP POLICY IF EXISTS "admin update ident base" ON public.identificacao_base;

CREATE POLICY "auth insert ident base"
  ON public.identificacao_base FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "auth update ident base"
  ON public.identificacao_base FOR UPDATE
  TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);
