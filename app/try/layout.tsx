import type { Metadata } from 'next';
import { NOINDEX } from '@/lib/seo';

export const metadata: Metadata = { ...NOINDEX, title: 'Try Waw' };

export default function TryLayout({ children }: { children: React.ReactNode }) {
  return children;
}
