// src/app/robots.ts
import type { MetadataRoute } from 'next';

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://mosstall-frontend.vercel.app'
)
  .trim()
  .replace(/\/$/, '');

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/se-busca', '/tienda/', '/product/', '/terminos', '/privacidad', '/fideicomiso'],
        disallow: [
          '/admin',
          '/dashboard',
          '/checkout',
          '/chat',
          '/auth',
          '/api',
          '/login',
          '/register',
          '/onboarding',
          '/publicar',
          '/profile/edit',
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}