import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Contact Us',
  description:
    'Have a question about Waw? Reach our team by email or through the contact form — we are happy to help your team get started.',
  path: '/contact',
  keywords: ['contact Waw', 'customer support', 'workspace help'],
});

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
