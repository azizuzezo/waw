/** Something the assistant did, shown as a card under its reply. */
export interface AssistantAction {
  kind: 'task' | 'reminder' | 'event' | 'note' | 'done' | 'updated' | 'cancelled' | 'habit' | 'habit_done' | 'resolution';
  id: string;
  title: string;
  /** A due date for tasks, a moment for reminders and events. */
  detail: string | null;
  /** Path inside the workspace. */
  path: string;
}

export interface AssistantMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  actions: AssistantAction[];
  source: 'app' | 'whatsapp';
  created_at: string;
}
