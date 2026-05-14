-- Ensure jenis.maciel is the ONLY master in the system
DO $$
DECLARE
  target_user_id uuid;
  row RECORD;
BEGIN
  -- Find jenis.maciel@app.local user
  SELECT u.id
  INTO target_user_id
  FROM auth.users u
  WHERE lower(u.email) = 'jenis.maciel@app.local'
  LIMIT 1;

  IF target_user_id IS NULL THEN
    -- Fallback: find any jenis.maciel user
    SELECT u.id
    INTO target_user_id
    FROM auth.users u
    WHERE split_part(lower(u.email), '@', 1) = 'jenis.maciel'
    ORDER BY CASE WHEN lower(u.email) = 'jenis.maciel@app.local' THEN 0 ELSE 1 END, u.created_at
    LIMIT 1;
  END IF;

  -- Remove master role from ALL users
  DELETE FROM public.user_roles
  WHERE role = 'master';

  -- Add master role ONLY to jenis.maciel
  IF target_user_id IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (target_user_id, 'master');
  END IF;
END $$;
