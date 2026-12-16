import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';

// Bundled instead of next/font/google: Google sometimes returns font URLs without
// a file extension, which crashes the Next.js 14 build
const interTight = localFont({
  src: './fonts/InterTight.woff2',
  weight: '400 700',
  variable: '--font-inter-tight',
  display: 'swap',
});
const jetbrainsMono = localFont({
  src: './fonts/JetBrainsMono.woff2',
  weight: '400 600',
  variable: '--font-jetbrains',
  display: 'swap',
});
const ibmPlexMono = localFont({
  src: [
    { path: './fonts/IBMPlexMono-400.woff2', weight: '400' },
    { path: './fonts/IBMPlexMono-500.woff2', weight: '500' },
    { path: './fonts/IBMPlexMono-600.woff2', weight: '600' },
  ],
  variable: '--font-ibm-plex',
  display: 'swap',
});
const spaceGrotesk = localFont({
  src: './fonts/SpaceGrotesk.woff2',
  weight: '400 600',
  variable: '--font-space-grotesk',
  display: 'swap',
});
const fraunces = localFont({
  src: './fonts/Fraunces.woff2',
  weight: '400 600',
  variable: '--font-fraunces',
  display: 'swap',
  adjustFontFallback: 'Times New Roman',
});

export const metadata: Metadata = {
  title: 'SunoStudio — AI Music Creation',
  description: 'Professional AI music generation studio',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={[
        interTight.variable,
        jetbrainsMono.variable,
        ibmPlexMono.variable,
        spaceGrotesk.variable,
        fraunces.variable,
      ].join(' ')}
    >
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
