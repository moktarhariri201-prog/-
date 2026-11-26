import type { Metadata, Viewport } from 'next';
import { Newsreader, Plus_Jakarta_Sans, Noto_Sans } from 'next/font/google';
import './globals.css';

const newsreader = Newsreader({
  variable: '--font-serif',
  subsets: ['latin'],
  display: 'swap',
});

const jakartaSans = Plus_Jakarta_Sans({
  variable: '--font-sans',
  subsets: ['latin'],
  display: 'swap',
});

const notoIpa = Noto_Sans({
  variable: '--font-ipa',
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Phonetics Folio — English Articulatory Phonetics & IPA Lab',
  description:
    'Interactive PWA study studio for English Articulatory Phonetics, Pulmonic Consonants, Vowel Quadrilateral, RP vs. GA comparisons, IPA Transcription, and Minimal Pairs Ear Training.',
  applicationName: 'Phonetics Folio',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Phonetics Folio',
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icon-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icon-192x192.png', sizes: '192x192', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#fbf9f5',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      className={`${newsreader.variable} ${jakartaSans.variable} ${notoIpa.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#fbf9f5] font-sans text-[#1c1917] selection:bg-[#d97706]/20 selection:text-[#1c1917]">
        {children}
      </body>
    </html>
  );
}
