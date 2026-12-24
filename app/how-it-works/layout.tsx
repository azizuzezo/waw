import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'How Waw Works',
  description:
    'Learn how to get started with Waw: create a workspace, add projects and tasks, then work together with your team — all in minutes.',
  path: '/how-it-works',
  keywords: ['how Waw works', 'workspace guide', 'team onboarding'],
});

export default function CaraKerjaLayout({ children }: { children: React.ReactNode }) {
  return children;
}
