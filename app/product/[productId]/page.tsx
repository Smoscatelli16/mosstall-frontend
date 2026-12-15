// app/product/[productId]/page.tsx
import { cache } from 'react';
import { Metadata } from 'next';
import ProductDetailClient from './ProductDetailClient';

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

const sanitizeImageUrl = (raw?: string | null): string | null => {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (/^https?:\/\/.+/i.test(trimmed)) return trimmed;
  if (/^\/[^/]/.test(trimmed)) return `${SITE_URL}${trimmed}`;
  return null;
};

const serializeJsonLdSafe = (payload: Record<string, unknown>): string =>
  JSON.stringify(payload)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');

const mapItemConditionSchema = (condition?: string | null): string | undefined => {
  if (condition === 'NUEVO') return 'https://schema.org/NewCondition';
  if (condition === 'USADO') return 'https://schema.org/UsedCondition';
  if (condition === 'REACONDICIONADO') return 'https://schema.org/RefurbishedCondition';
  return undefined;
};

const API_BASE_SERVER = resolveServerApiBase();

const getProductData = cache(async (productId: string) => {
  const cleanId = productId.trim();
  if (!cleanId || cleanId === 'undefined' || cleanId === 'null') return null;

  try {
    const res = await fetch(`${API_BASE_SERVER}/products/${encodeURIComponent(cleanId)}`, {
      next: { revalidate: 30 },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (error) {
    console.error('[Next.js Error] Error al obtener producto para metadata:', error);
    return null;
  }
});

const buildProductJsonLd = (product: any, productId: string): Record<string, unknown> | null => {
  if (!product || !product.store?.isMerchantVerified || product.isOwnerPreview) {
    return null;
  }

  const productUrl = `${SITE_URL}/product/${encodeURIComponent(productId)}`;
  const validImages = Array.isArray(product.images)
    ? product.images
        .map((img: unknown) => sanitizeImageUrl(typeof img === 'string' ? img : null))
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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ productId?: string; id?: string }>;
}): Promise<Metadata> {
  const resolvedParams = await params;
  const productId = resolvedParams.productId || resolvedParams.id || '';
  const product = await getProductData(productId);

  if (!product) {
    return {
      title: 'Producto no encontrado | Mission Vende',
      description: 'El producto o servicio solicitado no se encuentra disponible.',
    };
  }

  const title = `${product.title} | Mission Vende`;
  const description = product.description
    ? product.description.substring(0, 160)
    : `Mirá ${product.title} en Mission Vende.`;

  const firstSafeImage =
    Array.isArray(product.images) && product.images.length > 0
      ? sanitizeImageUrl(product.images[0])
      : null;
  const ogImage = firstSafeImage || `${SITE_URL}/iso-color.png`;
  const productUrl = `${SITE_URL}/product/${encodeURIComponent(productId)}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: productUrl,
      siteName: 'Mission Vende',
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: product.title,
        },
      ],
      locale: 'es_AR',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ productId?: string; id?: string }>;
}) {
  const resolvedParams = await params;
  const productId = resolvedParams.productId || resolvedParams.id || '';
  const initialProduct = await getProductData(productId);
  const productJsonLd = buildProductJsonLd(initialProduct, productId);

  return (
    <>
      {productJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLdSafe(productJsonLd) }}
        />
      )}
      <ProductDetailClient initialProduct={initialProduct} productId={productId} />
    </>
  );
}