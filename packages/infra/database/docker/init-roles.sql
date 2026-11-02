DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'tc96_app') THEN CREATE ROLE tc96_app NOLOGIN; END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'tc96_api') THEN
    CREATE ROLE tc96_api LOGIN PASSWORD 'tc96_api' IN ROLE tc96_app;
  END IF;
END $$;
