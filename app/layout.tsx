import type { Metadata, Viewport } from 'next';
import { Providers } from './providers';
import { JsonLd } from '@/components/seo/JsonLd';
import { SITE_URL, SITE_NAME } from '@/lib/seo';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Waw — Workspace for Modern Teams',
    template: '%s | Waw',
  },
  description:
    'Waw helps teams organize projects, tasks, notes, and collaboration in one workspace. Free for everyone.',
  keywords: ['Waw', 'workspace', 'project management', 'task management', 'team collaboration', 'kanban', 'team notes', 'workspace app'],
  authors: [{ name: 'Waw', url: SITE_URL }],
  creator: 'Waw',
  alternates: { canonical: '/' },
  icons: {
    icon: [{ url: '/favicon.png', type: 'image/png' }],
    apple: [{ url: '/favicon.png', type: 'image/png' }],
    shortcut: '/favicon.png',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: SITE_URL,
    title: 'Waw — Workspace for Modern Teams',
    description: 'Manage projects, tasks, notes, and your team in one easy-to-use workspace.',
    siteName: 'Waw',
    // Image comes from app/opengraph-image.tsx (dynamic, 1200×630, branded).
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Waw — Workspace for Modern Teams',
    description: 'Manage projects, tasks, notes, and your team in one easy-to-use workspace.',
    // Falls back to app/opengraph-image.tsx.
  },
  robots: { index: true, follow: true },
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } }
    : {}),
};

// Sitewide structured data — helps Google understand Waw as a brand
// entity (Organization) and enables the search box / sitelinks (WebSite).
const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/logo.png`,
  description: 'Waw is a collaboration workspace for teams and small businesses — projects, tasks, calendar, notes, and video meetings in one place.',
};

const websiteJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SITE_NAME,
  url: SITE_URL,
  inLanguage: 'en-US',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0f0f14' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <JsonLd data={organizationJsonLd} />
        <JsonLd data={websiteJsonLd} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
