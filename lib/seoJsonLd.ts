// lib/seoJsonLd.ts

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://mosstall-frontend.vercel.app'
)
  .trim()
  .replace(/\/$/, '');

export const resolveServerApiBase = (): string => {
  const raw = (
    process.env.NEXT_PUBLIC_API_URL || 'https://mosstall-desa-production.up.railway.app/api'
  )
    .trim()
    .replace(/\/$/, '');
  return raw.endsWith('/api') ? raw : `${raw}/api`;
};

export const sanitizeImageUrl = (
  raw?: string | null,
  options?: { absolute?: boolean }
): string | null => {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (/^https?:\/\/.+/i.test(trimmed)) return trimmed;
  if (/^\/[^/]/.test(trimmed)) {
    return options?.absolute ? `${SITE_URL}${trimmed}` : trimmed;
  }
  return null;
};

export const serializeJsonLdSafe = (payload: Record<string, unknown>): string =>
  JSON.stringify(payload)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

const mapItemConditionSchema = (condition?: string | null): string | undefined => {
  if (condition === 'NUEVO') return 'https://schema.org/NewCondition';
  if (condition === 'USADO') return 'https://schema.org/UsedCondition';
  if (condition === 'REACONDICIONADO') return 'https://schema.org/RefurbishedCondition';
  return undefined;
};

export interface StoreJsonLdInput {
  id: string;
  name: string;
  description?: string | null;
  logoUrl?: string | null;
  isMerchantVerified?: boolean;
  city: string;
  province: string;
  ratingAvg: number;
  reviewsCount: number;
}

export const buildStoreJsonLd = (
  input: StoreJsonLdInput
): Record<string, unknown> | null => {
  if (!input.isMerchantVerified) return null;

  const safeLogoUrl = sanitizeImageUrl(input.logoUrl, { absolute: true });

  return {
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: String(input.name || '').slice(0, 140),
    url: `${SITE_URL}/tienda/${encodeURIComponent(input.id)}`,
    description:
      input.description?.slice(0, 260) ||
      `Catálogo oficial de ${input.name} con Compra Protegida en Mission Vende.`,
    ...(safeLogoUrl ? { image: safeLogoUrl } : {}),
    address: {
      '@type': 'PostalAddress',
      addressLocality: input.city || 'Posadas',
      addressRegion: input.province || 'Misiones',
      addressCountry: 'AR',
    },
    ...(input.reviewsCount > 0 && input.ratingAvg > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: Number(input.ratingAvg.toFixed(1)),
            reviewCount: input.reviewsCount,
          },
        }
      : {}),
  };
};

export const buildProductJsonLd = (
  product: any,
  productId: string
): Record<string, unknown> | null => {
  if (!product || !product.store?.isMerchantVerified || product.isOwnerPreview) {
    return null;
  }

  const productUrl = `${SITE_URL}/product/${encodeURIComponent(productId)}`;
  const validImages = Array.isArray(product.images)
    ? product.images
        .map((img: unknown) =>
          sanitizeImageUrl(typeof img === 'string' ? img : null, { absolute: true })
        )
        .filter((url: string | null): url is string => Boolean(url))
        .slice(0, 6)
    : [];

  const isInStock =
    product.status === 'DISPONIBLE' &&
    (product.type !== 'PRODUCTO' || Number(product.stock) > 0);

  const numericPrice = Number(product.price);
  const currency = product.currency === 'USD' ? 'USD' : 'ARS';
  const itemCondition = mapItemConditionSchema(product.condition);

  const storeRating = Number(product.store?.ratingAverage || 0);
  const storeReviews = Number(product.store?.totalReviews || 0);

  return {
    '@context': 'https://schema.org',
    '@type': product.type === 'SERVICIO' ? 'Service' : 'Product',
    name: String(product.title || '').slice(0, 180),
    description: String(product.description || '').slice(0, 500),
    url: productUrl,
    ...(validImages.length > 0 ? { image: validImages } : {}),
    ...(product.brand
      ? {
          brand: {
            '@type': 'Brand',
            name: String(product.brand).slice(0, 80),
          },
        }
      : {}),
    ...(storeReviews > 0 && storeRating > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: Number(storeRating.toFixed(1)),
            reviewCount: storeReviews,
          },
        }
      : {}),
    offers: {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: currency,
      ...(Number.isFinite(numericPrice) && numericPrice > 0
        ? { price: Number(numericPrice.toFixed(2)) }
        : {}),
      availability: isInStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      ...(itemCondition ? { itemCondition } : {}),
      seller: {
        '@type': 'Organization',
        name: String(product.store?.name || 'Comercio en Mission Vende').slice(0, 120),
        ...(product.store?.id
          ? { url: `${SITE_URL}/tienda/${encodeURIComponent(String(product.store.id))}` }
          : {}),
      },
    },
  };
};