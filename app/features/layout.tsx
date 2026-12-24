import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Team Workspace Features',
  description:
    'Explore Waw features: kanban boards, task management, team calendar, collaborative notes, and native video meetings — all in one workspace for modern teams.',
  path: '/features',
  keywords: ['Waw features', 'kanban board', 'task management', 'team calendar', 'video meetings'],
});

export default function FiturLayout({ children }: { children: React.ReactNode }) {
  return children;
}
