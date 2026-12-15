// src/app/manifest.ts
import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Mission Vende — Compra Protegida en Misiones',
    short_name: 'Mission Vende',
    description:
      'Marketplace local de Posadas y Misiones con Fideicomiso, envío por Neo Mandados y Mercado Inverso.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f8fafc',
    theme_color: '#1a237e',
    lang: 'es-AR',
    categories: ['shopping', 'business'],
    icons: [
      {
        src: '/iso-color.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/iso-color.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}