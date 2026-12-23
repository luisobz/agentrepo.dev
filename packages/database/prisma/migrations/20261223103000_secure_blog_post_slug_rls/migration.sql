-- Protect BlogPostSlug from Supabase Data API roles (anon/authenticated).
-- Backend Prisma uses agentrepo_prisma with BYPASSRLS.
ALTER TABLE public."BlogPostSlug" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."BlogPostSlug" FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE public."BlogPostSlug" FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE public."BlogPostSlug" FROM authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'agentrepo_prisma') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."BlogPostSlug" TO agentrepo_prisma;
  END IF;
END $$;
