import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'About Us',
  description:
    'Waw is built by Duacincin to help teams and small businesses work more organized in one digital workspace.',
  path: '/about',
  keywords: ['about Waw', 'Duacincin', 'team workspace'],
});

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
