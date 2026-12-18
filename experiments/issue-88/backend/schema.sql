CREATE SCHEMA household;
CREATE TABLE household.households (
  id text PRIMARY KEY,
  name text NOT NULL
);
CREATE TABLE household.members (
  household_id text NOT NULL REFERENCES household.households,
  user_id text NOT NULL REFERENCES public."user" ON DELETE CASCADE,
  PRIMARY KEY (household_id, user_id)
);
CREATE TABLE household.totp_sessions (
  session_id text PRIMARY KEY REFERENCES public.session ON DELETE CASCADE
);
CREATE TABLE household.recipes (
  household_id text NOT NULL REFERENCES household.households,
  id text NOT NULL,
  revision integer NOT NULL CHECK (revision > 0),
  document jsonb NOT NULL,
  PRIMARY KEY (household_id, id)
);
CREATE TABLE household.weeks (
  household_id text NOT NULL REFERENCES household.households,
  id text NOT NULL,
  revision integer NOT NULL CHECK (revision > 0),
  document jsonb NOT NULL,
  PRIMARY KEY (household_id, id)
);

-- Recheck the current authoritative session, user and household on each statement.
CREATE FUNCTION household.can_access(target_household text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.session AS s
    JOIN public."user" AS u ON u.id = s."userId"
    JOIN household.members AS m ON m.user_id = u.id
    WHERE s.token = nullif(current_setting('issue88.session_token', true), '')
      AND s."expiresAt" > statement_timestamp()
      AND m.household_id = target_household
      AND u."emailVerified" IS TRUE
      AND (
        u."twoFactorEnabled" IS NOT TRUE
        OR EXISTS (SELECT 1 FROM household.totp_sessions AS t WHERE t.session_id = s.id)
      )
  );
$$;
REVOKE ALL ON FUNCTION household.can_access(text) FROM PUBLIC;
GRANT USAGE ON SCHEMA household TO issue88_api, issue88_auth;
GRANT EXECUTE ON FUNCTION household.can_access(text) TO issue88_api;
GRANT INSERT ON household.totp_sessions TO issue88_auth;

ALTER TABLE household.recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE household.weeks ENABLE ROW LEVEL SECURITY;
ALTER TABLE household.recipes FORCE ROW LEVEL SECURITY;
ALTER TABLE household.weeks FORCE ROW LEVEL SECURITY;
CREATE POLICY recipe_access ON household.recipes TO issue88_api
  USING (household.can_access(household_id)) WITH CHECK (household.can_access(household_id));
CREATE POLICY week_access ON household.weeks TO issue88_api
  USING (household.can_access(household_id)) WITH CHECK (household.can_access(household_id));
GRANT SELECT, INSERT, UPDATE (revision, document)
  ON household.recipes, household.weeks TO issue88_api;
