DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'identificacao_base'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.identificacao_base;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'identificacao_base_meta'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.identificacao_base_meta;
  END IF;
END $$;