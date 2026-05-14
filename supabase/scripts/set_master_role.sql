-- Script para garantir que jenis.maciel@app.local seja o ÚNICO master
-- Execute isto no Supabase SQL Editor

-- 1. Encontrar o user_id de jenis.maciel@app.local
SELECT id, email FROM auth.users WHERE lower(email) = 'jenis.maciel@app.local';

-- 2. Remover TODOS os roles de master (deixar vazio para garantir único)
DELETE FROM public.user_roles WHERE role = 'master';

-- 3. Adicionar master APENAS a jenis.maciel@app.local
DO $$
DECLARE
  target_user_id uuid;
BEGIN
  SELECT u.id
  INTO target_user_id
  FROM auth.users u
  WHERE lower(u.email) = 'jenis.maciel@app.local'
  LIMIT 1;

  IF target_user_id IS NOT NULL THEN
    -- Remove todos os roles antigos deste usuário
    DELETE FROM public.user_roles WHERE user_id = target_user_id;
    
    -- Adiciona apenas master
    INSERT INTO public.user_roles (user_id, role)
    VALUES (target_user_id, 'master');
    
    RAISE NOTICE 'Master role atribuído a jenis.maciel@app.local (%)' , target_user_id;
  ELSE
    RAISE NOTICE 'Usuário jenis.maciel@app.local não encontrado!';
  END IF;
END $$;

-- 4. Verificar resultado
SELECT u.email, STRING_AGG(ur.role, ', ') as roles 
FROM auth.users u
LEFT JOIN public.user_roles ur ON u.id = ur.user_id
WHERE lower(u.email) IN ('jenis.maciel@app.local', 'guilherme.silva@app.local', 'lucas.monteiro@app.local')
GROUP BY u.id, u.email
ORDER BY u.email;
