-- Trying Waw without an account, legwork kept with its task, and daily
-- limits for the features that cost more than one AI request.
-- Apply once to an existing database:
--   psql "$DATABASE_URL_UNPOOLED" -f db/migrations/2026-12-26-guests-and-legwork.sql
-- New databases get the same shape from db/schema.sql.

BEGIN;

-- One row per guest account Waw is about to create. Sign-ups by email are
-- refused without one (app/api/auth-hook). Server only.
CREATE TABLE guest_tickets (
  email text PRIMARY KEY,
  visitor text NOT NULL, -- keyed hash of the address, never the address itself
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON guest_tickets (created_at);
ALTER TABLE guest_tickets ENABLE ROW LEVEL SECURITY;

-- What the research agent found for a task, or its job while it works.
ALTER TABLE tasks ADD COLUMN legwork jsonb;

-- Requests per person and day for one costly feature. Server only.
CREATE TABLE feature_usage (
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  feature text NOT NULL,
  day date NOT NULL,
  requests integer NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, feature, day)
);
CREATE INDEX ON feature_usage (feature, day);
ALTER TABLE feature_usage ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON guest_tickets, feature_usage FROM authenticated;

COMMIT;
