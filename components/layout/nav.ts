import {
  AlarmClock, CalendarDays, CheckSquare, FolderKanban, MessageCircle, NotebookPen, ScanText, Settings, Sun, Users, Wrench,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem { label: string; path: string; icon: LucideIcon; keywords?: string }

/** The app's pages, grouped the way the sidebar shows them. */
export const NAV: { heading: string | null; items: NavItem[] }[] = [
  {
    heading: null,
    items: [
      { label: 'Today', path: 'dashboard', icon: Sun, keywords: 'home dashboard' },
      { label: 'Ask Waw', path: 'ask', icon: MessageCircle, keywords: 'chat assistant ai' },
    ],
  },
  {
    heading: 'Get it done',
    items: [
      { label: 'Tasks', path: 'tasks', icon: CheckSquare, keywords: 'board kanban todo' },
      { label: 'Reminders', path: 'reminders', icon: AlarmClock, keywords: 'whatsapp alarm' },
      { label: 'Calendar', path: 'calendar', icon: CalendarDays, keywords: 'events' },
    ],
  },
  {
    heading: 'Get help',
    items: [
      { label: 'Documents', path: 'documents', icon: ScanText, keywords: 'scan ocr receipt bill spending' },
      { label: 'Tools', path: 'tools', icon: Wrench, keywords: 'write translate summarize scam ai' },
      { label: 'Notes', path: 'notes', icon: NotebookPen },
    ],
  },
  {
    heading: 'Together',
    items: [
      { label: 'Projects', path: 'projects', icon: FolderKanban },
      { label: 'Team', path: 'team', icon: Users, keywords: 'members invite' },
    ],
  },
];

export const SETTINGS: NavItem = { label: 'Settings', path: 'settings', icon: Settings, keywords: 'profile notifications whatsapp api' };

export const isCurrent = (pathname: string, slug: string, path: string) => {
  const href = `/${slug}/${path}`;
  return pathname === href || pathname.startsWith(`${href}/`);
};
