-- Roles, cancel instead of delete, and admin-approved delete requests.
-- Apply once to an existing database:
--   psql "$DATABASE_URL_UNPOOLED" -f db/migrations/2026-12-25-roles-cancel-delete-requests.sql
-- New databases get the same shape from db/schema.sql.

-- ── Columns and types ───────────────────────────────────────────────────────

ALTER TYPE project_status ADD VALUE IF NOT EXISTS 'cancelled';

ALTER TABLE notes ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;
ALTER TABLE events ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;

DO $$ BEGIN
  CREATE TYPE deletion_request_status AS ENUM ('pending', 'approved', 'rejected', 'withdrawn');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS deletion_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  resource_type text NOT NULL CHECK (resource_type IN ('task', 'project', 'note', 'document', 'event')),
  resource_id uuid NOT NULL,
  resource_title text NOT NULL,
  reason text,
  requested_by uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status deletion_request_status NOT NULL DEFAULT 'pending',
  reviewed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS deletion_requests_workspace_status_idx ON deletion_requests (workspace_id, status);
CREATE INDEX IF NOT EXISTS deletion_requests_requested_by_idx ON deletion_requests (requested_by);

-- ── Access helpers ──────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION is_workspace_editor(ws_id uuid, u_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM workspace_members
    WHERE workspace_id = ws_id AND user_id = u_id AND role IN ('owner', 'admin', 'member')
  )
$$;

CREATE OR REPLACE FUNCTION can_edit_task(t_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM tasks WHERE id = t_id AND is_workspace_editor(workspace_id, current_user_id()))
$$;

-- ── Row level security: viewer is read-only, no direct deletes ──────────────

DROP POLICY IF EXISTS add ON projects;
DROP POLICY IF EXISTS remove ON projects;
CREATE POLICY add ON projects FOR INSERT WITH CHECK (is_workspace_editor(workspace_id, current_user_id()));

DROP POLICY IF EXISTS add ON tasks;
DROP POLICY IF EXISTS edit ON tasks;
DROP POLICY IF EXISTS remove ON tasks;
CREATE POLICY add ON tasks FOR INSERT WITH CHECK (is_workspace_editor(workspace_id, current_user_id()));
CREATE POLICY edit ON tasks FOR UPDATE USING (is_workspace_editor(workspace_id, current_user_id()));

DROP POLICY IF EXISTS add ON task_comments;
DROP POLICY IF EXISTS edit ON task_comments;
CREATE POLICY add ON task_comments FOR INSERT
  WITH CHECK (user_id = current_user_id() AND can_edit_task(task_id));
CREATE POLICY edit ON task_comments FOR UPDATE USING (user_id = current_user_id() AND can_edit_task(task_id));

DROP POLICY IF EXISTS add ON task_attachments;
CREATE POLICY add ON task_attachments FOR INSERT
  WITH CHECK (uploaded_by = current_user_id() AND can_edit_task(task_id));

DROP POLICY IF EXISTS add ON task_collaborators;
CREATE POLICY add ON task_collaborators FOR INSERT
  WITH CHECK (added_by = current_user_id() AND can_edit_task(task_id));

DROP POLICY IF EXISTS manage ON task_custom_field_values;
CREATE POLICY manage ON task_custom_field_values FOR ALL
  USING (can_edit_task(task_id)) WITH CHECK (can_edit_task(task_id));

DROP POLICY IF EXISTS add ON notes;
DROP POLICY IF EXISTS edit ON notes;
DROP POLICY IF EXISTS remove ON notes;
CREATE POLICY add ON notes FOR INSERT WITH CHECK (is_workspace_editor(workspace_id, current_user_id()));
CREATE POLICY edit ON notes FOR UPDATE USING (is_workspace_editor(workspace_id, current_user_id()));

DROP POLICY IF EXISTS add ON documents;
DROP POLICY IF EXISTS edit ON documents;
DROP POLICY IF EXISTS remove ON documents;
CREATE POLICY add ON documents FOR INSERT
  WITH CHECK (created_by = current_user_id() AND is_workspace_editor(workspace_id, current_user_id()));
CREATE POLICY edit ON documents FOR UPDATE
  USING (created_by = current_user_id())
  WITH CHECK (created_by = current_user_id() AND is_workspace_editor(workspace_id, current_user_id()));

DROP POLICY IF EXISTS manage ON events;
DROP POLICY IF EXISTS read ON events;
DROP POLICY IF EXISTS add ON events;
DROP POLICY IF EXISTS edit ON events;
CREATE POLICY read ON events FOR SELECT USING (is_workspace_member(workspace_id, current_user_id()));
CREATE POLICY add ON events FOR INSERT WITH CHECK (is_workspace_editor(workspace_id, current_user_id()));
CREATE POLICY edit ON events FOR UPDATE USING (is_workspace_editor(workspace_id, current_user_id()));

DROP POLICY IF EXISTS manage ON event_attendees;
DROP POLICY IF EXISTS read ON event_attendees;
DROP POLICY IF EXISTS add ON event_attendees;
DROP POLICY IF EXISTS edit ON event_attendees;
DROP POLICY IF EXISTS remove ON event_attendees;
CREATE POLICY read ON event_attendees FOR SELECT
  USING (EXISTS (SELECT 1 FROM events e WHERE e.id = event_id));
CREATE POLICY add ON event_attendees FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM events e WHERE e.id = event_id AND is_workspace_editor(e.workspace_id, current_user_id())));
CREATE POLICY edit ON event_attendees FOR UPDATE
  USING (EXISTS (SELECT 1 FROM events e WHERE e.id = event_id AND is_workspace_editor(e.workspace_id, current_user_id())));
CREATE POLICY remove ON event_attendees FOR DELETE
  USING (EXISTS (SELECT 1 FROM events e WHERE e.id = event_id AND is_workspace_editor(e.workspace_id, current_user_id())));

ALTER TABLE deletion_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS read ON deletion_requests;
DROP POLICY IF EXISTS add ON deletion_requests;
DROP POLICY IF EXISTS edit ON deletion_requests;
CREATE POLICY read ON deletion_requests FOR SELECT
  USING (is_workspace_member(workspace_id, current_user_id()));
CREATE POLICY add ON deletion_requests FOR INSERT
  WITH CHECK (requested_by = current_user_id() AND is_workspace_editor(workspace_id, current_user_id()));
CREATE POLICY edit ON deletion_requests FOR UPDATE
  USING (is_workspace_admin(workspace_id, current_user_id()))
  WITH CHECK (is_workspace_admin(workspace_id, current_user_id()));

-- ── Realtime change counter ─────────────────────────────────────────────────

DROP TRIGGER IF EXISTS bump_change_counter ON deletion_requests;
CREATE TRIGGER bump_change_counter AFTER INSERT OR UPDATE OR DELETE ON deletion_requests
  FOR EACH ROW EXECUTE FUNCTION bump_change_counter();

-- ── Grants for the browser role (new table and functions) ───────────────────

GRANT SELECT, INSERT, UPDATE ON deletion_requests TO authenticated;
GRANT EXECUTE ON FUNCTION is_workspace_editor(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION can_edit_task(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
