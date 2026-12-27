import {
  AlarmClock, CalendarDays, CheckSquare, FolderKanban, MessageCircle, NotebookPen, ScanText, Settings, Sprout, Sun, Target, Users, Wrench,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem { label: string; path: string; icon: LucideIcon; keywords?: string }

/** The pages in the bar at the top. */
export const NAV: NavItem[] = [
  { label: 'Today', path: 'dashboard', icon: Sun, keywords: 'home dashboard' },
  { label: 'Ask', path: 'ask', icon: MessageCircle, keywords: 'waw chat assistant ai' },
  { label: 'Tasks', path: 'tasks', icon: CheckSquare, keywords: 'board kanban todo' },
  { label: 'Reminders', path: 'reminders', icon: AlarmClock, keywords: 'whatsapp alarm' },
  { label: 'Habits', path: 'habits', icon: Sprout, keywords: 'streak routine daily' },
  { label: 'Calendar', path: 'calendar', icon: CalendarDays, keywords: 'events' },
  { label: 'Documents', path: 'documents', icon: ScanText, keywords: 'scan ocr receipt bill spending' },
  { label: 'Tools', path: 'tools', icon: Wrench, keywords: 'write translate summarize scam ai' },
  { label: 'Notes', path: 'notes', icon: NotebookPen },
];

/** Pages people open less often, behind "More". */
export const MORE: NavItem[] = [
  { label: 'Projects', path: 'projects', icon: FolderKanban },
  { label: 'Team', path: 'team', icon: Users, keywords: 'members invite' },
];

/** Pages reached from Today, the More sheet and Ctrl K, kept out of the narrow rail. */
export const EXTRA: NavItem[] = [
  { label: 'Resolution', path: 'resolution', icon: Target, keywords: 'goal new year resolution habit' },
];

export const SETTINGS: NavItem = { label: 'Settings', path: 'settings', icon: Settings, keywords: 'profile notifications whatsapp api' };

export const isCurrent = (pathname: string, slug: string, path: string) => {
  const href = `/${slug}/${path}`;
  return pathname === href || pathname.startsWith(`${href}/`);
};
