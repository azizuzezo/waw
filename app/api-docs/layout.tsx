import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'API Documentation',
  description:
    'Connect your Waw workspace to other tools through the REST API — create API keys and manage projects and tasks programmatically.',
  path: '/api-docs',
  keywords: ['Waw API', 'REST API', 'workspace integration', 'developer documentation'],
});

export default function ApiDocsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
