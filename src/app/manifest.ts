import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Phonetics Folio — English Articulatory Phonetics',
    short_name: 'Phonetics Folio',
    description:
      'Interactive study studio for English Consonants, Vowel Quadrilateral, RP vs. GA Transcriptions, and Minimal Pairs Ear Training.',
    start_url: '/',
    display: 'standalone',
    background_color: '#fbf9f5',
    theme_color: '#d97706',
    icons: [
      {
        src: '/icon-192x192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
      },
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}
