-- New Year resolutions: a goal turned into small habits, a first step and a weekly check-in.
-- Apply once to an existing database:
--   node scripts/apply-sql.mjs db/migrations/2026-12-27-resolutions.sql
-- New databases get the same shape from db/schema.sql.

BEGIN;

CREATE TABLE resolutions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  title text NOT NULL,
  why text,
  intro text,
  first_step text,
  check_in_question text,
  -- 0 is Sunday, 1 is Monday ... 6 is Saturday.
  check_in_day smallint NOT NULL DEFAULT 1 CHECK (check_in_day BETWEEN 0 AND 6),
  check_in_time text NOT NULL DEFAULT '09:00',
  started_on date NOT NULL DEFAULT current_date,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON resolutions (user_id, workspace_id);

-- A habit and its weekly check-in belong to one resolution.
ALTER TABLE habits ADD COLUMN resolution_id uuid REFERENCES resolutions(id) ON DELETE SET NULL;
ALTER TABLE reminders ADD COLUMN resolution_id uuid REFERENCES resolutions(id) ON DELETE SET NULL;

ALTER TABLE resolutions ENABLE ROW LEVEL SECURITY;
CREATE POLICY own ON resolutions FOR ALL
  USING (user_id = current_user_id())
  WITH CHECK (user_id = current_user_id() AND is_workspace_member(workspace_id, current_user_id()));
GRANT SELECT, INSERT, UPDATE, DELETE ON resolutions TO authenticated;

CREATE TRIGGER bump_change_counter AFTER INSERT OR UPDATE OR DELETE ON resolutions FOR EACH ROW EXECUTE FUNCTION bump_change_counter();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON resolutions FOR EACH ROW EXECUTE FUNCTION set_updated_at();

NOTIFY pgrst, 'reload schema';
COMMIT;
