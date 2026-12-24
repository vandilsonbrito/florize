-- Nobody reaches the schema by default. The application role gets only the right to use it.
-- Each migration that creates a table must also grant what the application may do with it.
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO florize_app;

-- PostgreSQL lets every role create temporary tables unless this is revoked.
DO $$
BEGIN
  EXECUTE format('REVOKE TEMPORARY ON DATABASE %I FROM PUBLIC', current_database());
END $$;
