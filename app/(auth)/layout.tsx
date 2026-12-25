import type { Metadata } from 'next';
import { SplitScreen } from '@/components/marketing/SplitScreen';
import { NOINDEX } from '@/lib/seo';

export const metadata: Metadata = { ...NOINDEX, title: 'Sign in' };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <SplitScreen>{children}</SplitScreen>;
}
