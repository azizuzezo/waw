// =============================================================================
// Global TypeScript types for Waw
// =============================================================================

export type WorkspaceRole = 'owner' | 'admin' | 'member' | 'viewer';
export type ProjectRole = 'lead' | 'member' | 'viewer';
export type ProjectStatus = 'active' | 'archived' | 'completed';
// Kanban columns are per-workspace and admin-editable (see TaskStatusDef /
// task_statuses table) — the key is an arbitrary workspace-scoped string,
// no longer a fixed set. 'backlog' | 'todo' | ... | 'cancelled' are just
// the seeded defaults, not the only valid values.
export type TaskStatus = string;
export type TaskFieldType = 'text' | 'number' | 'date' | 'select';
export type TaskPriority = 'no_priority' | 'urgent' | 'high' | 'medium' | 'low';
export type NotificationType =
  | 'task_assigned'
  | 'task_comment'
  | 'task_due_soon'
  | 'task_overdue'
  | 'project_invite'
  | 'workspace_invite'
  | 'mention'
  | 'task_collaborator';

// =============================================================================
// Database row types (see db/schema.sql)
// =============================================================================

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  created_at: string;
  updated_at: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  owner_id: string;
  default_assignee_id: string | null;
  whatsapp_notifications_enabled?: boolean;
  whatsapp_group_jid?: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceMember {
  id: string;
  workspace_id: string;
  user_id: string;
  role: WorkspaceRole;
  joined_at: string;
  profile?: Profile;
}

export interface WorkspaceInvitation {
  id: string;
  workspace_id: string;
  email: string;
  role: WorkspaceRole;
  token: string;
  invited_by: string | null;
  accepted_at: string | null;
  expires_at: string;
  created_at: string;
  inviter?: Profile;
}

export interface Project {
  id: string;
  workspace_id: string;
  name: string;
  description: string | null;
  color: string;
  icon: string;
  status: ProjectStatus;
  cover_image_url: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  // joined fields
  member_count?: number;
  task_count?: number;
  completed_task_count?: number;
}

export interface ProjectMember {
  id: string;
  project_id: string;
  user_id: string;
  role: ProjectRole;
  joined_at: string;
  profile?: Profile;
}

export interface Task {
  id: string;
  project_id: string;
  workspace_id: string;
  /** Per-workspace sequential number (#1, #2 ...), assigned by the DB. */
  task_number: number;
  parent_task_id: string | null;
  title: string;
  description: Record<string, unknown> | null; // Tiptap JSON
  description_text: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assignee_id: string | null;
  created_by: string | null;
  due_date: string | null;
  completed_at: string | null;
  position: number;
  estimated_hours: number | null;
  labels: string[];
  created_at: string;
  updated_at: string;
  // joined fields
  assignee?: Profile;
  creator?: Profile;
  project?: Project;
  subtasks?: Task[];
  comment_count?: number;
  attachment_count?: number;
}

export interface TaskComment {
  id: string;
  task_id: string;
  user_id: string;
  body: Record<string, unknown>; // Tiptap JSON
  body_text: string | null;
  created_at: string;
  updated_at: string;
  user?: Profile;
}

// A single Kanban column, admin-defined per workspace (task_statuses table).
export interface TaskStatusDef {
  id: string;
  workspace_id: string;
  key: string;
  name: string;
  color: string;
  position: number;
  is_done: boolean;
  created_at: string;
}

// An admin-defined custom field (task_custom_fields table).
export interface TaskCustomFieldDef {
  id: string;
  workspace_id: string;
  name: string;
  field_type: TaskFieldType;
  options: string[]; // only meaningful when field_type === 'select'
  position: number;
  created_at: string;
}

// The value of one custom field on one task (task_custom_field_values table).
export interface TaskCustomFieldValue {
  id: string;
  task_id: string;
  field_id: string;
  value: string | number | null;
  updated_at: string;
}

export interface TaskAttachment {
  id: string;
  task_id: string;
  uploaded_by: string | null;
  storage_path: string;
  name: string;
  size_bytes: number | null;
  mime_type: string | null;
  created_at: string;
  uploader?: Profile;
}

export interface TaskCollaborator {
  id: string;
  task_id: string;
  user_id: string;
  added_by: string | null;
  created_at: string;
  profile?: Profile;
}

export interface Note {
  id: string;
  workspace_id: string;
  project_id: string | null;
  title: string;
  content: Record<string, unknown> | null; // Tiptap JSON
  content_text: string | null;
  icon: string;
  cover_image_url: string | null;
  is_public: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  creator?: Profile;
}

export interface ActivityLog {
  id: string;
  workspace_id: string;
  user_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  resource_name: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  user?: Profile;
}

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  actor_id: string | null;
  workspace_id: string | null;
  created_at: string;
  actor?: Profile;
}

export type MeetingStatus = 'scheduled' | 'live' | 'ended';

export interface Meeting {
  id: string;
  workspace_id: string;
  project_id: string | null;
  title: string;
  description: string | null;
  room_name: string;
  status: MeetingStatus;
  scheduled_at: string | null;
  started_at: string | null;
  ended_at: string | null;
  created_by: string | null;
  created_at: string;
  // joined fields
  creator?: Profile;
  participants?: MeetingParticipant[];
  participant_count?: number;
}

export interface MeetingParticipant {
  id: string;
  meeting_id: string;
  user_id: string;
  role: 'host' | 'participant';
  invited: boolean;
  joined_at: string | null;
  left_at: string | null;
  profile?: Profile;
}

export type EventRecurrence = 'none' | 'daily' | 'weekly' | 'monthly';

export interface CalendarEvent {
  id: string;
  workspace_id: string;
  title: string;
  description: string | null;
  location: string | null;
  color: string;
  start_at: string;
  end_at: string;
  all_day: boolean;
  recurrence: EventRecurrence;
  recurrence_until: string | null;
  reminder_minutes: number | null;
  meeting_id: string | null;
  google_event_id: string | null;
  synced_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  // joined
  attendees?: EventAttendee[];
  meeting?: Meeting;
}

export interface EventAttendee {
  id: string;
  event_id: string;
  user_id: string;
  status: 'invited' | 'accepted' | 'declined';
  profile?: Profile;
}

// =============================================================================
// UI / App types
// =============================================================================

export interface KanbanColumn {
  id: TaskStatus;
  title: string;
  tasks: Task[];
}

export interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  isActive?: boolean;
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export type ViewMode = 'kanban' | 'list' | 'calendar' | 'timeline';

export interface PaginatedResponse<T> {
  data: T[];
  count: number;
  page: number;
  pageSize: number;
}

export interface ApiKey {
  id: string;
  workspace_id: string;
  name: string;
  key_hash: string;
  key_prefix: string;
  created_by: string | null;
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
}
