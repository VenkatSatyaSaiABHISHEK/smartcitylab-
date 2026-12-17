-- Run this in Supabase Dashboard -> SQL Editor
-- Creates all 14 tables matching the Firebase Firestore collections,
-- enables Row Level Security with public access policies, and enables Realtime.

DO $$
DECLARE
  tbl TEXT;
  tables TEXT[] := ARRAY[
    'users',
    'students',
    'projects',
    'batches',
    'faculty',
    'news',
    'blogs',
    'quests',
    'teams',
    'tasks',
    'submissions',
    'settings',
    'network_locations',
    'network_credentials'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    EXECUTE format('
      CREATE TABLE IF NOT EXISTS public.%I (
        id TEXT PRIMARY KEY,
        data JSONB NOT NULL DEFAULT ''{}''::jsonb,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    ', tbl);

    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);

    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = tbl
        AND policyname = 'Allow public read_write on ' || tbl
    ) THEN
      EXECUTE format('
        CREATE POLICY %I
          ON public.%I
          FOR ALL
          USING (true)
          WITH CHECK (true);
      ', 'Allow public read_write on ' || tbl, tbl);
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', tbl);
    END IF;
  END LOOP;

  GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
  GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
  GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
END $$;
