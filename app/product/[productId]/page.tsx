// app/product/[productId]/page.tsx
import { cache } from 'react';
import { Metadata } from 'next';
import {
  SITE_URL,
  buildProductJsonLd,
  resolveServerApiBase,
  sanitizeImageUrl,
  serializeJsonLdSafe,
} from '../../../lib/seoJsonLd';
import ProductDetailClient from './ProductDetailClient';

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
      ? sanitizeImageUrl(product.images[0], { absolute: true })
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