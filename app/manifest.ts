import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Waw — Workspace for Modern Teams',
    short_name: 'Waw',
    description: 'Projects, tasks, calendar, notes, and video meetings in one workspace for modern teams.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#106CD8',
    lang: 'en',
    icons: [
      { src: '/favicon.png', sizes: '512x512', type: 'image/png' },
      { src: '/logo-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
