import type { Metadata, Viewport } from 'next';
import '@fontsource/manrope/500.css';
import '@fontsource/manrope/600.css';
import '@fontsource/manrope/700.css';
import '@fontsource/manrope/800.css';
import '@fontsource/sora/600.css';
import '@fontsource/sora/700.css';
import './globals.css';


export const metadata: Metadata = {
  title: 'Mitopolis',
  description: 'Ta santé en city-builder.',
  appleWebApp: { capable: true, title: 'Mitopolis', statusBarStyle: 'black-translucent' },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#0A1626', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
