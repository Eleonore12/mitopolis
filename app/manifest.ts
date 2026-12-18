import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Mitopolis',
    short_name: 'Mitopolis',
    description: 'Ta santé en city-builder.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0A1626',
    theme_color: '#0A1626',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
    ],
  };
}
