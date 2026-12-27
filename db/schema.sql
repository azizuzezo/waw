-- Waw database schema (Neon Postgres 18, Neon Auth, Neon Data API).
-- Apply to an empty database with: npm run db:setup
--
-- The browser queries Postgres through the Data API as the `authenticated`
-- role, so every table has row level security. Users live in neon_auth."user".

-- ── Helpers ─────────────────────────────────────────────────────────────────

-- RETURN binds auth.user_id() now: `authenticated` may run that function but
-- has no USAGE on the auth schema to look it up by name.
CREATE FUNCTION current_user_id() RETURNS uuid
  LANGUAGE sql STABLE RETURN auth.user_id()::uuid;

CREATE FUNCTION set_updated_at() RETURNS trigger
  LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at := now(); RETURN NEW; END $$;

CREATE TYPE workspace_role AS ENUM ('owner', 'admin', 'member', 'viewer');
CREATE TYPE project_status AS ENUM ('active', 'archived', 'completed', 'cancelled');
CREATE TYPE project_role AS ENUM ('lead', 'member', 'viewer');
CREATE TYPE deletion_request_status AS ENUM ('pending', 'approved', 'rejected', 'withdrawn');
CREATE TYPE task_priority AS ENUM ('no_priority', 'urgent', 'high', 'medium', 'low');
CREATE TYPE notification_type AS ENUM (
  'task_assigned', 'task_comment', 'task_due_soon', 'task_overdue',
  'project_invite', 'workspace_invite', 'mention', 'task_collaborator', 'reminder'
);

-- ── People and workspaces ───────────────────────────────────────────────────

CREATE TABLE profiles (
  id uuid PRIMARY KEY REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  full_name text,
  avatar_url text,
  bio text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  description text,
  logo_url text,
  owner_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  default_assignee_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE workspace_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role workspace_role NOT NULL DEFAULT 'member',
  joined_at timestamptz DEFAULT now(),
  UNIQUE (workspace_id, user_id)
);
CREATE INDEX ON workspace_members (user_id);

CREATE TABLE workspace_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  email text NOT NULL,
  role workspace_role NOT NULL DEFAULT 'member',
  token text UNIQUE NOT NULL DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  invited_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  accepted_at timestamptz,
  expires_at timestamptz DEFAULT now() + interval '7 days',
  created_at timestamptz DEFAULT now()
);
CREATE INDEX ON workspace_invitations (workspace_id);

CREATE TABLE user_preferences (
  user_id uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  theme text DEFAULT 'system' CHECK (theme IN ('light', 'dark', 'system')),
  locale text DEFAULT 'en',
  email_notifications boolean DEFAULT true,
  push_notifications boolean DEFAULT true,
  default_view text DEFAULT 'kanban',
  onboarding_completed boolean DEFAULT false,
  -- The day a spending month begins, for people paid on the 25th.
  month_starts_on smallint NOT NULL DEFAULT 1 CHECK (month_starts_on BETWEEN 1 AND 28),
  updated_at timestamptz DEFAULT now()
);

-- Only the SHA-256 hash of a key is stored; the key itself is shown once.
CREATE TABLE api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name text NOT NULL,
  key_hash text UNIQUE NOT NULL,
  key_prefix text NOT NULL,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz DEFAULT now()
);
CREATE INDEX ON api_keys (workspace_id);

-- ── Projects and tasks ──────────────────────────────────────────────────────

CREATE TABLE projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  color text DEFAULT '#106CD8',
  icon text DEFAULT '📁',
  status project_status NOT NULL DEFAULT 'active',
  cover_image_url text,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
CREATE INDEX ON projects (workspace_id);

CREATE TABLE project_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role project_role NOT NULL DEFAULT 'member',
  joined_at timestamptz DEFAULT now(),
  UNIQUE (project_id, user_id)
);

-- Board columns. tasks.status stores the key, which survives a rename.
CREATE TABLE task_statuses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  key text NOT NULL,
  name text NOT NULL,
  color text NOT NULL DEFAULT '#6B7280',
  position double precision NOT NULL DEFAULT 0,
  is_done boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now(),
  UNIQUE (workspace_id, key)
);

CREATE TABLE tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_number integer NOT NULL,
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  parent_task_id uuid REFERENCES tasks(id) ON DELETE CASCADE,
  title text NOT NULL,
  description jsonb,
  description_text text,
  status text NOT NULL DEFAULT 'todo',
  priority task_priority NOT NULL DEFAULT 'no_priority',
  assignee_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  due_date date,
  completed_at timestamptz,
  position double precision DEFAULT 0,
  estimated_hours numeric(6, 2),
  labels text[] DEFAULT '{}',
  legwork jsonb, -- what the research agent found, or its job while it works
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE (workspace_id, task_number)
);
CREATE INDEX ON tasks (project_id);
CREATE INDEX ON tasks (assignee_id);
CREATE INDEX ON tasks (workspace_id, due_date);

CREATE TABLE workspace_task_counters (
  workspace_id uuid PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
  last_number integer NOT NULL DEFAULT 0
);

CREATE TABLE task_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  body jsonb NOT NULL,
  body_text text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
CREATE INDEX ON task_comments (task_id, created_at);

CREATE TABLE task_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  uploaded_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  storage_path text NOT NULL,
  name text NOT NULL,
  size_bytes bigint,
  mime_type text,
  created_at timestamptz DEFAULT now()
);
CREATE INDEX ON task_attachments (task_id);

CREATE TABLE task_collaborators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  added_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE (task_id, user_id)
);

CREATE TABLE task_custom_fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name text NOT NULL,
  field_type text NOT NULL CHECK (field_type IN ('text', 'number', 'date', 'select')),
  options jsonb DEFAULT '[]',
  position double precision NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);
CREATE INDEX ON task_custom_fields (workspace_id);

CREATE TABLE task_custom_field_values (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  field_id uuid NOT NULL REFERENCES task_custom_fields(id) ON DELETE CASCADE,
  value jsonb,
  updated_at timestamptz DEFAULT now(),
  UNIQUE (task_id, field_id)
);

-- ── Notes and calendar ──────────────────────────────────────────────────────

CREATE TABLE notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  project_id uuid REFERENCES projects(id) ON DELETE SET NULL,
  title text DEFAULT 'Untitled',
  content jsonb,
  content_text text,
  icon text DEFAULT '📝',
  cover_image_url text,
  is_public boolean DEFAULT false,
  cancelled_at timestamptz,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
CREATE INDEX ON notes (workspace_id, updated_at DESC);

CREATE TABLE events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  location text,
  color text NOT NULL DEFAULT '#106CD8',
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  all_day boolean NOT NULL DEFAULT false,
  recurrence text NOT NULL DEFAULT 'none' CHECK (recurrence IN ('none', 'daily', 'weekly', 'monthly')),
  recurrence_until date,
  google_event_id text,
  synced_at timestamptz,
  cancelled_at timestamptz,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON events (workspace_id, start_at);
CREATE INDEX ON events (workspace_id, google_event_id);

CREATE TABLE event_attendees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'invited' CHECK (status IN ('invited', 'accepted', 'declined')),
  UNIQUE (event_id, user_id)
);

-- Work data is never deleted directly. A member asks an admin to delete it;
-- the admin approves (the server then removes the row) or rejects. The
-- request itself stays as an audit trail.
CREATE TABLE deletion_requests (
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
CREATE INDEX ON deletion_requests (workspace_id, status);
CREATE INDEX ON deletion_requests (requested_by);

CREATE TABLE google_calendar_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  google_email text,
  access_token text,
  refresh_token text,
  token_expiry timestamptz,
  calendar_id text NOT NULL DEFAULT 'primary',
  last_synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, workspace_id)
);

-- ── Documents, reminders, assistant ─────────────────────────────────────────

-- Papers people keep (bills, contracts, IDs). Private unless shared.
CREATE TABLE documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  shared boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'reading' CHECK (status IN ('reading', 'ready', 'failed')),
  title text NOT NULL,
  category text NOT NULL DEFAULT 'other' CHECK (category IN (
    'bill', 'receipt', 'contract', 'identity', 'insurance', 'health', 'school', 'travel', 'note', 'other'
  )),
  summary text,
  facts jsonb NOT NULL DEFAULT '[]',
  dates jsonb NOT NULL DEFAULT '[]',
  tables jsonb NOT NULL DEFAULT '[]',
  amount numeric(16, 2),
  currency text,
  spent_on date,
  spend_category text,
  body text,
  job text, -- signed Document AI job while status is 'reading'
  file_name text NOT NULL,
  mime_type text,
  size_bytes bigint,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON documents (workspace_id, created_at DESC);
CREATE INDEX ON documents (created_by);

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

-- A New Year resolution: a goal turned into small habits, a first step and a weekly check-in.
CREATE TABLE resolutions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  title text NOT NULL,
  why text,
  intro text,
  first_step text,
  check_in_question text,
  check_in_day smallint NOT NULL DEFAULT 1 CHECK (check_in_day BETWEEN 0 AND 6),
  check_in_time text NOT NULL DEFAULT '09:00',
  started_on date NOT NULL DEFAULT current_date,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON resolutions (user_id, workspace_id);
ALTER TABLE habits ADD COLUMN resolution_id uuid REFERENCES resolutions(id) ON DELETE SET NULL;
ALTER TABLE reminders ADD COLUMN resolution_id uuid REFERENCES resolutions(id) ON DELETE SET NULL;

CREATE TABLE habit_checks (
  habit_id uuid NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  day date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (habit_id, day)
);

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

CREATE TABLE reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  title text NOT NULL,
  note text,
  remind_at timestamptz NOT NULL,
  repeat text NOT NULL DEFAULT 'none' CHECK (repeat IN ('none', 'daily', 'weekly', 'monthly')),
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'done')),
  document_id uuid REFERENCES documents(id) ON DELETE CASCADE,
  task_id uuid REFERENCES tasks(id) ON DELETE CASCADE,
  event_id uuid REFERENCES events(id) ON DELETE CASCADE,
  -- A habit's nudge is a daily reminder that dispatch skips once it is done.
  habit_id uuid UNIQUE REFERENCES habits(id) ON DELETE CASCADE,
  last_sent_at timestamptz,
  last_result text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON reminders (remind_at) WHERE status = 'scheduled';
CREATE INDEX ON reminders (user_id, remind_at);

-- One conversation with the assistant per person and workspace, shared by the
-- app and WhatsApp.
CREATE TABLE chat_messages (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  content text NOT NULL,
  actions jsonb NOT NULL DEFAULT '[]',
  source text NOT NULL DEFAULT 'app' CHECK (source IN ('app', 'whatsapp')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON chat_messages (user_id, workspace_id, id DESC);

-- Where a person wants to be reached. Server only: a phone number counts
-- once its owner has typed the code Waw sent to it.
CREATE TABLE notification_settings (
  user_id uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  workspace_id uuid REFERENCES workspaces(id) ON DELETE SET NULL,
  timezone text NOT NULL DEFAULT 'Asia/Jakarta',
  phone text,
  phone_verified_at timestamptz,
  whatsapp_enabled boolean NOT NULL DEFAULT true,
  email_enabled boolean NOT NULL DEFAULT true,
  briefing_enabled boolean NOT NULL DEFAULT false,
  briefing_time time NOT NULL DEFAULT '07:00',
  briefing_next_at timestamptz,
  code_hash text,
  code_expires_at timestamptz,
  code_attempts integer NOT NULL DEFAULT 0,
  codes_sent integer NOT NULL DEFAULT 0,
  codes_day date,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ON notification_settings (phone) WHERE phone_verified_at IS NOT NULL;
CREATE INDEX ON notification_settings (briefing_next_at) WHERE briefing_enabled;

-- ── Activity, notifications, presence, live updates ─────────────────────────

CREATE TABLE activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id uuid,
  resource_name text,
  metadata jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);
CREATE INDEX ON activity_logs (workspace_id, created_at DESC);

CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type notification_type NOT NULL,
  title text NOT NULL,
  body text,
  link text,
  read boolean DEFAULT false,
  actor_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  workspace_id uuid REFERENCES workspaces(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now()
);
CREATE INDEX ON notifications (user_id, created_at DESC);

CREATE TABLE presence (
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  page text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'online',
  last_seen timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, user_id)
);

-- AI requests per person per day. Only the server touches it (no policies).
CREATE TABLE ai_usage (
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  day date NOT NULL,
  requests integer NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, day)
);

-- Requests per person and day for one costly feature. Server only.
CREATE TABLE feature_usage (
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  feature text NOT NULL,
  day date NOT NULL,
  requests integer NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, feature, day)
);
CREATE INDEX ON feature_usage (feature, day);

-- One row per guest account Waw is about to create. Sign-ups by email are
-- refused without one (app/api/auth-hook). Server only.
CREATE TABLE guest_tickets (
  email text PRIMARY KEY,
  visitor text NOT NULL, -- keyed hash of the address, never the address itself
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON guest_tickets (created_at);

-- One counter per (table, scope). Triggers bump it on every write, and open
-- tabs poll it to learn that something changed without refetching everything.
CREATE TABLE change_counters (
  table_name text NOT NULL,
  scope uuid NOT NULL,
  version bigint NOT NULL DEFAULT 1,
  PRIMARY KEY (scope, table_name)
);

-- ── Access helpers ──────────────────────────────────────────────────────────

CREATE FUNCTION is_workspace_member(ws_id uuid, u_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM workspace_members WHERE workspace_id = ws_id AND user_id = u_id)
$$;

CREATE FUNCTION is_workspace_admin(ws_id uuid, u_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM workspace_members
    WHERE workspace_id = ws_id AND user_id = u_id AND role IN ('owner', 'admin')
  )
$$;

-- Owner, admin and member can change work data. Viewer is read-only.
CREATE FUNCTION is_workspace_editor(ws_id uuid, u_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM workspace_members
    WHERE workspace_id = ws_id AND user_id = u_id AND role IN ('owner', 'admin', 'member')
  )
$$;

CREATE FUNCTION shares_workspace(a uuid, b uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM workspace_members x JOIN workspace_members y USING (workspace_id)
    WHERE x.user_id = a AND y.user_id = b
  )
$$;

CREATE FUNCTION can_access_task(t_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM tasks WHERE id = t_id AND is_workspace_member(workspace_id, current_user_id()))
$$;

CREATE FUNCTION can_admin_task(t_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM tasks WHERE id = t_id AND is_workspace_admin(workspace_id, current_user_id()))
$$;

CREATE FUNCTION can_edit_task(t_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM tasks WHERE id = t_id AND is_workspace_editor(workspace_id, current_user_id()))
$$;

-- ── Row level security ──────────────────────────────────────────────────────

DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;
-- workspace_task_counters, change_counters, ai_usage, feature_usage, guest_tickets and notification_settings have no policies on purpose:
-- only SECURITY DEFINER functions and the server touch them.

CREATE POLICY read ON profiles FOR SELECT
  USING (id = current_user_id() OR shares_workspace(current_user_id(), id));
CREATE POLICY edit ON profiles FOR UPDATE
  USING (id = current_user_id()) WITH CHECK (id = current_user_id());

CREATE POLICY own ON user_preferences FOR ALL
  USING (user_id = current_user_id()) WITH CHECK (user_id = current_user_id());

CREATE POLICY read ON workspaces FOR SELECT
  USING (owner_id = current_user_id() OR is_workspace_member(id, current_user_id()));
CREATE POLICY add ON workspaces FOR INSERT WITH CHECK (owner_id = current_user_id());
CREATE POLICY edit ON workspaces FOR UPDATE
  USING (owner_id = current_user_id() OR is_workspace_admin(id, current_user_id()));
CREATE POLICY remove ON workspaces FOR DELETE USING (owner_id = current_user_id());

CREATE POLICY read ON workspace_members FOR SELECT
  USING (user_id = current_user_id() OR is_workspace_member(workspace_id, current_user_id()));
-- The owner adds themselves first; invited people join via accept_invitation().
CREATE POLICY add ON workspace_members FOR INSERT WITH CHECK (
  is_workspace_admin(workspace_id, current_user_id())
  OR (user_id = current_user_id() AND EXISTS (
    SELECT 1 FROM workspaces w WHERE w.id = workspace_id AND w.owner_id = current_user_id()
  ))
);
CREATE POLICY edit ON workspace_members FOR UPDATE
  USING (is_workspace_admin(workspace_id, current_user_id()));
CREATE POLICY remove ON workspace_members FOR DELETE
  USING (user_id = current_user_id() OR is_workspace_admin(workspace_id, current_user_id()));

CREATE POLICY read ON workspace_invitations FOR SELECT
  USING (is_workspace_member(workspace_id, current_user_id()));
CREATE POLICY add ON workspace_invitations FOR INSERT
  WITH CHECK (is_workspace_admin(workspace_id, current_user_id()));
CREATE POLICY remove ON workspace_invitations FOR DELETE
  USING (is_workspace_admin(workspace_id, current_user_id()));

CREATE POLICY manage ON api_keys FOR ALL
  USING (is_workspace_admin(workspace_id, current_user_id()))
  WITH CHECK (is_workspace_admin(workspace_id, current_user_id()) AND created_by = current_user_id());

CREATE POLICY read ON projects FOR SELECT USING (is_workspace_member(workspace_id, current_user_id()));
CREATE POLICY add ON projects FOR INSERT WITH CHECK (is_workspace_editor(workspace_id, current_user_id()));
CREATE POLICY edit ON projects FOR UPDATE USING (
  is_workspace_admin(workspace_id, current_user_id())
  OR EXISTS (
    SELECT 1 FROM project_members pm
    WHERE pm.project_id = projects.id AND pm.user_id = current_user_id() AND pm.role IN ('lead', 'member')
  )
);
-- No DELETE policy: projects are cancelled, or deleted after an admin approves a request.

CREATE FUNCTION can_admin_project(p_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM projects WHERE id = p_id AND is_workspace_admin(workspace_id, current_user_id()))
$$;
CREATE FUNCTION can_access_project(p_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM projects WHERE id = p_id AND is_workspace_member(workspace_id, current_user_id()))
$$;
CREATE POLICY read ON project_members FOR SELECT USING (can_access_project(project_id));
CREATE POLICY manage ON project_members FOR ALL
  USING (can_admin_project(project_id)) WITH CHECK (can_admin_project(project_id));

CREATE POLICY read ON task_statuses FOR SELECT USING (is_workspace_member(workspace_id, current_user_id()));
CREATE POLICY manage ON task_statuses FOR ALL
  USING (is_workspace_admin(workspace_id, current_user_id()))
  WITH CHECK (is_workspace_admin(workspace_id, current_user_id()));

CREATE POLICY read ON tasks FOR SELECT USING (is_workspace_member(workspace_id, current_user_id()));
CREATE POLICY add ON tasks FOR INSERT WITH CHECK (is_workspace_editor(workspace_id, current_user_id()));
CREATE POLICY edit ON tasks FOR UPDATE USING (is_workspace_editor(workspace_id, current_user_id()));
-- No DELETE policy: tasks are cancelled (status = 'cancelled'), or deleted after an admin approves a request.

CREATE POLICY read ON task_comments FOR SELECT USING (can_access_task(task_id));
CREATE POLICY add ON task_comments FOR INSERT
  WITH CHECK (user_id = current_user_id() AND can_edit_task(task_id));
CREATE POLICY edit ON task_comments FOR UPDATE USING (user_id = current_user_id() AND can_edit_task(task_id));
CREATE POLICY remove ON task_comments FOR DELETE
  USING (user_id = current_user_id() OR can_admin_task(task_id));

CREATE POLICY read ON task_attachments FOR SELECT USING (can_access_task(task_id));
CREATE POLICY add ON task_attachments FOR INSERT
  WITH CHECK (uploaded_by = current_user_id() AND can_edit_task(task_id));
CREATE POLICY remove ON task_attachments FOR DELETE
  USING (uploaded_by = current_user_id() OR can_admin_task(task_id));

CREATE POLICY read ON task_collaborators FOR SELECT USING (can_access_task(task_id));
CREATE POLICY add ON task_collaborators FOR INSERT
  WITH CHECK (added_by = current_user_id() AND can_edit_task(task_id));
CREATE POLICY remove ON task_collaborators FOR DELETE
  USING (added_by = current_user_id() OR user_id = current_user_id() OR can_admin_task(task_id));

CREATE POLICY read ON task_custom_fields FOR SELECT USING (is_workspace_member(workspace_id, current_user_id()));
CREATE POLICY manage ON task_custom_fields FOR ALL
  USING (is_workspace_admin(workspace_id, current_user_id()))
  WITH CHECK (is_workspace_admin(workspace_id, current_user_id()));
CREATE POLICY manage ON task_custom_field_values FOR ALL
  USING (can_edit_task(task_id)) WITH CHECK (can_edit_task(task_id));

CREATE POLICY read ON notes FOR SELECT
  USING (is_public OR is_workspace_member(workspace_id, current_user_id()));
CREATE POLICY add ON notes FOR INSERT WITH CHECK (is_workspace_editor(workspace_id, current_user_id()));
CREATE POLICY edit ON notes FOR UPDATE USING (is_workspace_editor(workspace_id, current_user_id()));
-- No DELETE policy: notes are cancelled (cancelled_at), or deleted after an admin approves a request.

CREATE POLICY read ON documents FOR SELECT USING (
  is_workspace_member(workspace_id, current_user_id()) AND (shared OR created_by = current_user_id())
);
CREATE POLICY add ON documents FOR INSERT
  WITH CHECK (created_by = current_user_id() AND is_workspace_editor(workspace_id, current_user_id()));
CREATE POLICY edit ON documents FOR UPDATE
  USING (created_by = current_user_id())
  WITH CHECK (created_by = current_user_id() AND is_workspace_editor(workspace_id, current_user_id()));
-- No DELETE policy: documents are cancelled (cancelled_at), or deleted after an admin approves a request.

CREATE POLICY own ON reminders FOR ALL
  USING (user_id = current_user_id())
  WITH CHECK (user_id = current_user_id() AND is_workspace_member(workspace_id, current_user_id()));

CREATE POLICY own ON habits FOR ALL
  USING (user_id = current_user_id())
  WITH CHECK (user_id = current_user_id() AND is_workspace_member(workspace_id, current_user_id()));
CREATE POLICY own ON resolutions FOR ALL
  USING (user_id = current_user_id())
  WITH CHECK (user_id = current_user_id() AND is_workspace_member(workspace_id, current_user_id()));
CREATE POLICY own ON habit_checks FOR ALL
  USING (user_id = current_user_id())
  WITH CHECK (user_id = current_user_id() AND EXISTS (SELECT 1 FROM habits h WHERE h.id = habit_id));
CREATE POLICY own ON budgets FOR ALL
  USING (user_id = current_user_id())
  WITH CHECK (user_id = current_user_id() AND is_workspace_member(workspace_id, current_user_id()));

CREATE POLICY read ON chat_messages FOR SELECT USING (user_id = current_user_id());
CREATE POLICY remove ON chat_messages FOR DELETE USING (user_id = current_user_id());

CREATE POLICY read ON events FOR SELECT USING (is_workspace_member(workspace_id, current_user_id()));
CREATE POLICY add ON events FOR INSERT WITH CHECK (is_workspace_editor(workspace_id, current_user_id()));
CREATE POLICY edit ON events FOR UPDATE USING (is_workspace_editor(workspace_id, current_user_id()));
-- No DELETE policy: events are cancelled (cancelled_at), or deleted after an admin approves a request.
-- The subquery is itself filtered by the events policy.
CREATE POLICY read ON event_attendees FOR SELECT
  USING (EXISTS (SELECT 1 FROM events e WHERE e.id = event_id));
CREATE POLICY add ON event_attendees FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM events e WHERE e.id = event_id AND is_workspace_editor(e.workspace_id, current_user_id())));
CREATE POLICY edit ON event_attendees FOR UPDATE
  USING (EXISTS (SELECT 1 FROM events e WHERE e.id = event_id AND is_workspace_editor(e.workspace_id, current_user_id())));
CREATE POLICY remove ON event_attendees FOR DELETE
  USING (EXISTS (SELECT 1 FROM events e WHERE e.id = event_id AND is_workspace_editor(e.workspace_id, current_user_id())));

CREATE POLICY read ON deletion_requests FOR SELECT
  USING (is_workspace_member(workspace_id, current_user_id()));
CREATE POLICY add ON deletion_requests FOR INSERT
  WITH CHECK (requested_by = current_user_id() AND is_workspace_editor(workspace_id, current_user_id()));
CREATE POLICY edit ON deletion_requests FOR UPDATE
  USING (is_workspace_admin(workspace_id, current_user_id()))
  WITH CHECK (is_workspace_admin(workspace_id, current_user_id()));

CREATE POLICY own ON google_calendar_connections FOR ALL
  USING (user_id = current_user_id()) WITH CHECK (user_id = current_user_id());

CREATE POLICY read ON activity_logs FOR SELECT USING (is_workspace_member(workspace_id, current_user_id()));
CREATE POLICY add ON activity_logs FOR INSERT
  WITH CHECK (user_id = current_user_id() AND is_workspace_member(workspace_id, current_user_id()));

CREATE POLICY read ON notifications FOR SELECT USING (user_id = current_user_id());
CREATE POLICY edit ON notifications FOR UPDATE USING (user_id = current_user_id());
CREATE POLICY remove ON notifications FOR DELETE USING (user_id = current_user_id());
CREATE POLICY add ON notifications FOR INSERT WITH CHECK (
  actor_id = current_user_id()
  AND is_workspace_member(workspace_id, current_user_id())
  AND is_workspace_member(workspace_id, user_id)
);

CREATE POLICY read ON presence FOR SELECT USING (is_workspace_member(workspace_id, current_user_id()));
CREATE POLICY own ON presence FOR ALL
  USING (user_id = current_user_id())
  WITH CHECK (user_id = current_user_id() AND is_workspace_member(workspace_id, current_user_id()));

-- ── Triggers ────────────────────────────────────────────────────────────────

CREATE FUNCTION seed_task_statuses() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO task_statuses (workspace_id, key, name, color, position, is_done) VALUES
    (NEW.id, 'backlog', 'Backlog', '#9CA3AF', 0, false),
    (NEW.id, 'todo', 'Todo', '#0EA5E9', 1, false),
    (NEW.id, 'in_progress', 'In Progress', '#F59E0B', 2, false),
    (NEW.id, 'in_review', 'Review', '#8B5CF6', 3, false),
    (NEW.id, 'done', 'Done', '#10B981', 4, true),
    (NEW.id, 'cancelled', 'Cancelled', '#EF4444', 5, false);
  RETURN NEW;
END $$;
CREATE TRIGGER seed_task_statuses AFTER INSERT ON workspaces
  FOR EACH ROW EXECUTE FUNCTION seed_task_statuses();

-- Admins may edit a workspace, but only the owner can hand it over.
CREATE FUNCTION protect_owner() RETURNS trigger
  LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id AND current_user_id() IS DISTINCT FROM OLD.owner_id THEN
    RAISE EXCEPTION 'Only the current owner can transfer workspace ownership';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER protect_owner BEFORE UPDATE ON workspaces
  FOR EACH ROW EXECUTE FUNCTION protect_owner();

-- Task numbers (#1, #2, ...) are per workspace, assigned here, never changed.
CREATE FUNCTION assign_task_number() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.task_number := OLD.task_number;
    RETURN NEW;
  END IF;
  INSERT INTO workspace_task_counters AS c (workspace_id, last_number) VALUES (NEW.workspace_id, 1)
  ON CONFLICT (workspace_id) DO UPDATE SET last_number = c.last_number + 1
  RETURNING c.last_number INTO NEW.task_number;
  RETURN NEW;
END $$;
CREATE TRIGGER assign_task_number BEFORE INSERT OR UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION assign_task_number();

CREATE FUNCTION log_activity() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_TABLE_NAME = 'tasks' AND TG_OP = 'INSERT' THEN
    INSERT INTO activity_logs (workspace_id, user_id, action, resource_type, resource_id, resource_name)
    VALUES (NEW.workspace_id, NEW.created_by, 'task.created', 'task', NEW.id, NEW.title);
  ELSIF TG_TABLE_NAME = 'tasks' THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      INSERT INTO activity_logs (workspace_id, user_id, action, resource_type, resource_id, resource_name, metadata)
      VALUES (NEW.workspace_id, COALESCE(current_user_id(), NEW.assignee_id), 'task.status_changed', 'task',
              NEW.id, NEW.title, jsonb_build_object('from', OLD.status, 'to', NEW.status));
    END IF;
  ELSIF TG_TABLE_NAME = 'projects' THEN
    INSERT INTO activity_logs (workspace_id, user_id, action, resource_type, resource_id, resource_name)
    VALUES (NEW.workspace_id, NEW.created_by, 'project.created', 'project', NEW.id, NEW.name);
  ELSE
    INSERT INTO activity_logs (workspace_id, user_id, action, resource_type, resource_id)
    VALUES (NEW.workspace_id, NEW.user_id, 'member.joined', 'member', NEW.user_id);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER log_activity AFTER INSERT OR UPDATE ON tasks FOR EACH ROW EXECUTE FUNCTION log_activity();
CREATE TRIGGER log_activity AFTER INSERT ON projects FOR EACH ROW EXECUTE FUNCTION log_activity();
CREATE TRIGGER log_activity AFTER INSERT ON workspace_members FOR EACH ROW EXECUTE FUNCTION log_activity();

CREATE FUNCTION bump_change_counter() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r jsonb := to_jsonb(COALESCE(NEW, OLD));
  scopes uuid[] := ARRAY[r->>'workspace_id', r->>'user_id', r->>'task_id', r->>'project_id', r->>'event_id']::uuid[];
BEGIN
  IF TG_TABLE_NAME IN ('workspaces', 'profiles', 'projects', 'tasks') THEN
    scopes := scopes || (r->>'id')::uuid;
  END IF;
  IF TG_TABLE_NAME = 'event_attendees' THEN
    scopes := scopes || (SELECT workspace_id FROM events WHERE id = (r->>'event_id')::uuid);
  END IF;
  INSERT INTO change_counters AS c (table_name, scope)
  SELECT DISTINCT TG_TABLE_NAME, s FROM unnest(scopes) s WHERE s IS NOT NULL ORDER BY s
  ON CONFLICT (scope, table_name) DO UPDATE SET version = c.version + 1;
  RETURN NULL;
END $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles', 'workspaces', 'workspace_members', 'workspace_invitations', 'api_keys', 'projects',
    'project_members', 'task_statuses', 'tasks', 'task_comments', 'task_attachments', 'task_collaborators',
    'task_custom_fields', 'task_custom_field_values', 'notes', 'documents',
    'reminders', 'habits', 'habit_checks', 'resolutions', 'budgets', 'events', 'event_attendees', 'deletion_requests', 'activity_logs', 'notifications'
  ] LOOP
    EXECUTE format('CREATE TRIGGER bump_change_counter AFTER INSERT OR UPDATE OR DELETE ON %I
                    FOR EACH ROW EXECUTE FUNCTION bump_change_counter()', t);
  END LOOP;
  FOR t IN
    SELECT table_name FROM information_schema.columns
    WHERE table_schema = 'public' AND column_name = 'updated_at'
  LOOP
    EXECUTE format('CREATE TRIGGER set_updated_at BEFORE UPDATE ON %I
                    FOR EACH ROW EXECUTE FUNCTION set_updated_at()', t);
  END LOOP;
END $$;

-- ── Functions the app calls ─────────────────────────────────────────────────

CREATE FUNCTION get_changes(scopes uuid[])
  RETURNS TABLE (table_name text, scope uuid, version bigint)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.table_name, c.scope, c.version FROM change_counters c WHERE c.scope = ANY (scopes)
$$;

-- Neon Auth owns the user table, so profiles are created on first use rather
-- than by a trigger. lib/db/profile.ts calls this after sign-in.
CREATE FUNCTION ensure_profile(u_id uuid) RETURNS void
  LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO profiles (id, email, full_name, avatar_url)
  SELECT id, email, NULLIF(name, ''), image FROM neon_auth."user" WHERE id = u_id
  ON CONFLICT (id) DO NOTHING
$$;

CREATE FUNCTION accept_invitation(invite_token text) RETURNS uuid
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  inv workspace_invitations;
  caller_email text;
BEGIN
  SELECT email INTO caller_email FROM neon_auth."user" WHERE id = current_user_id();
  IF caller_email IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT * INTO inv FROM workspace_invitations WHERE token = invite_token FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invitation not found'; END IF;
  IF inv.accepted_at IS NOT NULL THEN RAISE EXCEPTION 'Invitation already accepted'; END IF;
  IF inv.expires_at < now() THEN RAISE EXCEPTION 'Invitation expired'; END IF;
  IF lower(inv.email) <> lower(caller_email) THEN
    RAISE EXCEPTION 'Invitation was sent to a different email';
  END IF;

  PERFORM ensure_profile(current_user_id());
  INSERT INTO workspace_members (workspace_id, user_id, role)
  VALUES (inv.workspace_id, current_user_id(), inv.role)
  ON CONFLICT (workspace_id, user_id) DO NOTHING;
  UPDATE workspace_invitations SET accepted_at = now() WHERE id = inv.id;
  RETURN inv.workspace_id;
END $$;

CREATE FUNCTION transfer_workspace_ownership(ws_id uuid, new_owner_id uuid) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := current_user_id();
BEGIN
  IF NOT EXISTS (SELECT 1 FROM workspaces WHERE id = ws_id AND owner_id = me) THEN
    RAISE EXCEPTION 'Only the current owner can transfer ownership';
  END IF;
  IF NOT is_workspace_member(ws_id, new_owner_id) THEN
    RAISE EXCEPTION 'The new owner must already be a member of this workspace';
  END IF;
  UPDATE workspace_members SET role = 'admin' WHERE workspace_id = ws_id AND user_id = me;
  UPDATE workspace_members SET role = 'owner' WHERE workspace_id = ws_id AND user_id = new_owner_id;
  UPDATE workspaces SET owner_id = new_owner_id WHERE id = ws_id;
END $$;

-- ── Grants: signed-in users only ────────────────────────────────────────────

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
REVOKE ALL ON workspace_task_counters, change_counters, ai_usage, feature_usage, guest_tickets, notification_settings FROM authenticated;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;
REVOKE EXECUTE ON FUNCTION ensure_profile(uuid) FROM authenticated;
NOTIFY pgrst, 'reload schema';
