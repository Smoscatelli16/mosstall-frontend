// src/app/sitemap.ts
import type { MetadataRoute } from 'next';

export const revalidate = 3600;

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://mosstall-frontend.vercel.app'
)
  .trim()
  .replace(/\/$/, '');

const resolveServerApiBase = (): string => {
  const raw = (
    process.env.NEXT_PUBLIC_API_URL || 'https://mosstall-desa-production.up.railway.app/api'
  )
    .trim()
    .replace(/\/$/, '');
  return raw.endsWith('/api') ? raw : `${raw}/api`;
};

interface SeoFeedPayload {
  stores?: Array<{ id: string; slug?: string; updatedAt?: string }>;
  products?: Array<{ id: string; updatedAt?: string }>;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticEntries: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: 'hourly', priority: 1.0 },
    { url: `${SITE_URL}/se-busca`, lastModified: now, changeFrequency: 'hourly', priority: 0.9 },
    { url: `${SITE_URL}/fideicomiso`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/terminos`, lastModified: now, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${SITE_URL}/privacidad`, lastModified: now, changeFrequency: 'monthly', priority: 0.4 },
  ];

  try {
    const res = await fetch(`${resolveServerApiBase()}/seo/sitemap-feed`, {
      next: { revalidate: 3600 },
    });
    if (!res.ok) return staticEntries;

    const data: SeoFeedPayload = await res.json();

    const storeEntries: MetadataRoute.Sitemap = (Array.isArray(data.stores) ? data.stores : [])
      .slice(0, 500)
      .map((store) => ({
        url: `${SITE_URL}/tienda/${encodeURIComponent(store.id)}`,
        lastModified: store.updatedAt ? new Date(store.updatedAt) : now,
        changeFrequency: 'daily',
        priority: 0.8,
      }));

    const productEntries: MetadataRoute.Sitemap = (
      Array.isArray(data.products) ? data.products : []
    )
      .slice(0, 2000)
      .map((product) => ({
        url: `${SITE_URL}/product/${encodeURIComponent(product.id)}`,
        lastModified: product.updatedAt ? new Date(product.updatedAt) : now,
        changeFrequency: 'daily',
        priority: 0.85,
      }));

    return [...staticEntries, ...storeEntries, ...productEntries];
  } catch {
    return staticEntries;
  }
}