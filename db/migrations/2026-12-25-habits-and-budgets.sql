-- Habits with streaks, and monthly spending limits.
-- Apply once to an existing database:
--   psql "$DATABASE_URL_UNPOOLED" -f db/migrations/2026-12-25-habits-and-budgets.sql
-- New databases get the same shape from db/schema.sql.

BEGIN;

-- Habits are personal, like reminders. Stopping one archives it.
CREATE TABLE habits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  title text NOT NULL,
  small text, -- the version that takes five minutes
  per_week smallint NOT NULL DEFAULT 7 CHECK (per_week BETWEEN 1 AND 7),
  started_on date NOT NULL DEFAULT current_date,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON habits (user_id, workspace_id);

CREATE TABLE habit_checks (
  habit_id uuid NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  day date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (habit_id, day)
);

-- A habit's nudge is a daily reminder that dispatch skips once it is done.
ALTER TABLE reminders ADD COLUMN habit_id uuid UNIQUE REFERENCES habits(id) ON DELETE CASCADE;

-- What one person wants to spend at most per group and month.
CREATE TABLE budgets (
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  category text NOT NULL,
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  amount numeric(16, 2) NOT NULL CHECK (amount > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, workspace_id, category, currency)
);

-- The day a spending month begins, for people paid on the 25th.
ALTER TABLE user_preferences ADD COLUMN month_starts_on smallint NOT NULL DEFAULT 1 CHECK (month_starts_on BETWEEN 1 AND 28);

ALTER TABLE habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE habit_checks ENABLE ROW LEVEL SECURITY;
ALTER TABLE budgets ENABLE ROW LEVEL SECURITY;
CREATE POLICY own ON habits FOR ALL
  USING (user_id = current_user_id())
  WITH CHECK (user_id = current_user_id() AND is_workspace_member(workspace_id, current_user_id()));
CREATE POLICY own ON habit_checks FOR ALL
  USING (user_id = current_user_id())
  WITH CHECK (user_id = current_user_id() AND EXISTS (SELECT 1 FROM habits h WHERE h.id = habit_id));
CREATE POLICY own ON budgets FOR ALL
  USING (user_id = current_user_id())
  WITH CHECK (user_id = current_user_id() AND is_workspace_member(workspace_id, current_user_id()));
GRANT SELECT, INSERT, UPDATE, DELETE ON habits, habit_checks, budgets TO authenticated;

CREATE TRIGGER bump_change_counter AFTER INSERT OR UPDATE OR DELETE ON habits FOR EACH ROW EXECUTE FUNCTION bump_change_counter();
CREATE TRIGGER bump_change_counter AFTER INSERT OR UPDATE OR DELETE ON habit_checks FOR EACH ROW EXECUTE FUNCTION bump_change_counter();
CREATE TRIGGER bump_change_counter AFTER INSERT OR UPDATE OR DELETE ON budgets FOR EACH ROW EXECUTE FUNCTION bump_change_counter();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON habits FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON budgets FOR EACH ROW EXECUTE FUNCTION set_updated_at();

NOTIFY pgrst, 'reload schema';
COMMIT;
