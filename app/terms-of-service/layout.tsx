import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Terms of Service',
  description: 'Waw terms of service: the terms and conditions for using our workspace platform.',
  path: '/terms-of-service',
});

export default function TermsOfServiceLayout({ children }: { children: React.ReactNode }) {
  return children;
}
