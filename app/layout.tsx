import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { Providers } from './providers';
import { JsonLd } from '@/components/seo/JsonLd';
import { SITE_URL, SITE_NAME } from '@/lib/seo';
import './globals.css';

// Open shapes and a tall x-height keep it readable at the small sizes lists need.
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Waw: the thing you keep putting off, done today',
    template: '%s | Waw',
  },
  description:
    'Say what needs doing. Waw writes the task, finds deadlines in your paperwork and reminds you on WhatsApp or by email. Free.',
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
    title: 'Waw: the thing you keep putting off, done today',
    description: 'Say what needs doing. Waw writes the task, finds deadlines in your paperwork and reminds you on WhatsApp or by email. Free.',
    siteName: 'Waw',
    // Image comes from app/opengraph-image.tsx (dynamic, 1200×630, branded).
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Waw: the thing you keep putting off, done today',
    description: 'Say what needs doing. Waw writes the task, finds deadlines in your paperwork and reminds you on WhatsApp or by email. Free.',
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
  description: 'A free helper for everyday tasks, paperwork and reminders.',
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
    { media: '(prefers-color-scheme: light)', color: '#FFFFFF' },
    { media: '(prefers-color-scheme: dark)', color: '#0A0C10' },
  ],
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={jakarta.variable} data-scroll-behavior="smooth" suppressHydrationWarning>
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
