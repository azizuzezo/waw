import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Waw: get everyday things done',
    short_name: 'Waw',
    description: 'Tasks, documents, reminders and an assistant in one free workspace.',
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
