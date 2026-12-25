import type { TaskPriority } from '@/types';

export const INBOX_CATEGORIES = ['work', 'money', 'meeting', 'personal', 'other'] as const;
export type InboxCategory = (typeof INBOX_CATEGORIES)[number];

export const MAX_TEXT = 20_000;
/** Kept under the 4.5 MB request limit of serverless hosts. */
export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export const FILE_TYPES = [
  'application/pdf', 'image/png', 'image/jpeg', 'image/tiff',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

export interface SuggestedTask {
  title: string;
  detail: string | null;
  dueDate: string | null;
  assigneeId: string | null;
  priority: TaskPriority;
}

export interface InboxResult {
  actionable: boolean;
  /** Sarvam Prism's probability that the message asks for something, 0 to 1. */
  confidence: number;
  category: InboxCategory;
  summary: string;
  tasks: SuggestedTask[];
  replyDraft: string | null;
}
