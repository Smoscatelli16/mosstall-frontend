// app/tienda/[id]/page.tsx
import { cache } from 'react';
import { Metadata } from 'next';
import Link from 'next/link';
import StoreAvatar from '../../../components/StoreAvatar';
import ShareButton from '../../../components/ShareButton';
import StoreCatalogClient from './StoreCatalogClient';

type ProfessionalProfile = {
  profession: string | null;
  biography: string | null;
  experienceYears: number | null;
  education: string | null;
  certifications: string[];
};

type ReviewItem = {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  reviewer: { name: string | null; avatarUrl?: string | null };
};

type StoreOwner = {
  id: string;
  name: string | null;
  avatarUrl?: string | null;
  ratingAverage?: number;
  totalReviews?: number;
  createdAt?: string;
  professionalProfile: ProfessionalProfile | null;
  reviewsReceived?: ReviewItem[];
};

type StoreData = {
  id: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  type: string;
  isMerchantVerified?: boolean;
  createdAt: string;
  ratingAverage: number | null;
  totalReviews: number;
  totalSales?: number;
  effectiveRatingAverage?: number;
  effectiveTotalReviews?: number;
  effectiveTotalSales?: number;
  address?: {
    city: string;
    province: string;
  } | null;
  owner: StoreOwner;
  products: any[];
};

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
  if (/^https?:\/\/.+/i.test(trimmed) || /^\/[^/]/.test(trimmed)) {
    return trimmed;
  }
  return null;
};

const serializeJsonLdSafe = (payload: Record<string, unknown>): string =>
  JSON.stringify(payload)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');

const API_BASE_SERVER = resolveServerApiBase();

// Deduplicado por request entre generateMetadata y StorePage mediante React cache()
const getStoreData = cache(async (storeIdentifier: string): Promise<StoreData | null> => {
  if (!storeIdentifier || storeIdentifier === 'undefined' || storeIdentifier === 'null') {
    return null;
  }

  try {
    const cleanId = encodeURIComponent(storeIdentifier.trim());
    const primaryRes = await fetch(`${API_BASE_SERVER}/stores/public/${cleanId}`, {
      cache: 'no-store',
    });

    if (primaryRes.ok) {
      return await primaryRes.json();
    }

    const fallbackRes = await fetch(`${API_BASE_SERVER}/stores/${cleanId}`, {
      cache: 'no-store',
    });

    if (fallbackRes.ok) {
      return await fallbackRes.json();
    }

    return null;
  } catch (error) {
    console.error('[Next.js Server] Falla al cargar tienda pública:', error);
    return null;
  }
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const resolvedParams = await params;
  const store = await getStoreData(resolvedParams.id);

  if (!store) {
    return { title: 'Tienda no encontrada | Mission Vende' };
  }

  const title = `${store.name} | Tienda Oficial en Mission Vende`;
  const description = store.description
    ? store.description.substring(0, 160)
    : `Explorá el catálogo de ${store.name} con compra protegida en Mission Vende.`;

  const safeLogo = sanitizeImageUrl(store.logoUrl);

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      siteName: 'Mission Vende',
      ...(safeLogo ? { images: [{ url: safeLogo, alt: store.name }] } : {}),
    },
  };
}

export default async function StorePage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const store = await getStoreData(resolvedParams.id);

  if (!store) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center font-sans px-4">
        <div className="border border-slate-200 bg-white p-8 md:p-10 rounded-3xl text-center max-w-md shadow-sm">
          <span className="text-5xl block mb-4">🏪</span>
          <h2 className="text-slate-900 font-black text-xl mb-2">No encontramos esta tienda</h2>
          <p className="text-slate-600 text-sm font-medium leading-relaxed">
            Es posible que el enlace haya cambiado o que el comercio no esté disponible en este
            momento.
          </p>
          <Link
            href="/"
            className="mt-6 inline-block bg-[#1a237e] hover:bg-[#121858] text-white px-6 py-3 rounded-xl font-black text-sm transition-colors"
          >
            Explorar catálogo principal
          </Link>
        </div>
      </div>
    );
  }

  const isService = store.type === 'SERVICE_PROFESSIONAL';
  const isDigital = store.type === 'DIGITAL_CREATOR';
  const isProduct = store.type === 'PRODUCT_STORE';
  const profProfile = store.owner?.professionalProfile;

  const ratingAvg = Number(
    store.effectiveRatingAverage ?? store.ratingAverage ?? store.owner?.ratingAverage ?? 0
  );
  const reviewsCount = Number(
    store.effectiveTotalReviews ?? store.totalReviews ?? store.owner?.totalReviews ?? 0
  );
  const salesCount = Number(store.effectiveTotalSales ?? store.totalSales ?? 0);
  const city = store.address?.city || 'Posadas';
  const province = store.address?.province || 'Misiones';
  const locationLabel = `${city}, ${province}`;
  const recentReviews = store.owner?.reviewsReceived || [];
  const safeBannerUrl = sanitizeImageUrl(store.bannerUrl);
  const safeLogoUrl = sanitizeImageUrl(store.logoUrl);
  const safeCertifications = (profProfile?.certifications || [])
    .slice(0, 4)
    .map((url) => sanitizeImageUrl(url))
    .filter((url): url is string => Boolean(url));

  // TASK 69.1: Schema.org Store / LocalBusiness solo para tiendas verificadas (sin datos privados)
  const storeJsonLd = store.isMerchantVerified
    ? {
        '@context': 'https://schema.org',
        '@type': 'Store',
        name: store.name,
        url: `${SITE_URL}/tienda/${encodeURIComponent(store.id)}`,
        description:
          store.description?.slice(0, 260) ||
          `Catálogo oficial de ${store.name} con Compra Protegida en Mission Vende.`,
        ...(safeLogoUrl ? { image: safeLogoUrl } : {}),
        address: {
          '@type': 'PostalAddress',
          addressLocality: city,
          addressRegion: province,
          addressCountry: 'AR',
        },
        ...(reviewsCount > 0 && ratingAvg > 0
          ? {
              aggregateRating: {
                '@type': 'AggregateRating',
                ratingValue: Number(ratingAvg.toFixed(1)),
                reviewCount: reviewsCount,
              },
            }
          : {}),
      }
    : null;

  // Proyección explícita de campos públicos antes de serializar hacia Client Component
  const safeProducts = Array.isArray(store.products)
    ? store.products.map((p) => ({
        id: p.id,
        title: p.title,
        description: p.description,
        price: p.price,
        currency: p.currency,
        createdAt: p.createdAt,
        type: p.type,
        status: p.status,
        images: Array.isArray(p.images) ? p.images : [],
        condition: p.condition ?? null,
        brand: p.brand ?? null,
        model: p.model ?? null,
        year: p.year ?? null,
        mileage: p.mileage ?? null,
        category: p.category
          ? { id: p.category.id, name: p.category.name, slug: p.category.slug }
          : undefined,
        store: {
          id: store.id,
          name: store.name,
          logoUrl: store.logoUrl,
          type: store.type,
        },
      }))
    : [];

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 pb-20 font-sans">
      {storeJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLdSafe(storeJsonLd) }}
        />
      )}

      <div className="relative w-full h-44 md:h-56 overflow-hidden bg-gradient-to-r from-[#1a237e] via-[#1e3a8a] to-[#0f172a]">
        <div className="absolute -top-24 -right-24 w-80 h-80 bg-white/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-blue-400/15 rounded-full blur-2xl pointer-events-none" />
        {safeBannerUrl && (
          <img
            src={safeBannerUrl}
            alt={`Portada de ${store.name}`}
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover mix-blend-overlay opacity-45"
          />
        )}
      </div>

      <div className="container mx-auto max-w-6xl px-4 relative z-10 -mt-20 md:-mt-24">
        <div className="bg-white rounded-3xl p-6 md:p-9 shadow-md border border-slate-200/80 mb-8">
          <div className="flex flex-col md:flex-row gap-6 md:gap-8 items-center md:items-start">
            <StoreAvatar
              logoUrl={store.logoUrl}
              name={store.name}
              size="xl"
              shape="rounded"
              className="border-4 border-white shadow-lg"
            />

            <div className="flex-1 text-center md:text-left min-w-0">
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 mb-2">
                <span className="text-[11px] font-black text-[#1a237e] bg-indigo-50 border border-indigo-100 px-3 py-1 rounded-full uppercase tracking-wider">
                  {isProduct && '🛍️ Tienda Oficial'}
                  {isService && '🛠️ Servicios Profesionales'}
                  {isDigital && '💻 Creador Digital'}
                </span>

                {store.isMerchantVerified && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                    ✓ Comercio Verificado
                  </span>
                )}

                <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-3 py-1 rounded-full">
                  📍 {locationLabel}
                </span>
              </div>

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <h1 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
                  {store.name}
                </h1>

                <div className="flex flex-wrap items-center justify-center md:justify-end gap-2 shrink-0">
                  <ShareButton
                    title={`${store.name} en Mission Vende`}
                    text={`Mirá el catálogo de ${store.name} en Mission Vende`}
                    path={`/tienda/${encodeURIComponent(store.id)}`}
                    label="Compartir tienda"
                  />

                  {store.owner?.id && (
                    <Link
                      href={`/profile/${store.owner.id}`}
                      className="inline-flex items-center justify-center gap-2 bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 px-4 py-2 rounded-xl transition-colors text-xs font-bold text-slate-700"
                    >
                      <span className="text-slate-400">Titular:</span>
                      <span className="text-[#1a237e] font-black">
                        {store.owner.name || 'Ver perfil'}
                      </span>
                      <span>→</span>
                    </Link>
                  )}
                </div>
              </div>

              {store.description && (
                <p className="mt-3 text-slate-600 font-medium text-sm md:text-base leading-relaxed max-w-3xl">
                  {store.description}
                </p>
              )}

              <div className="grid grid-cols-3 gap-3 sm:max-w-lg mt-6 pt-5 border-t border-slate-100">
                <div className="bg-slate-50 rounded-2xl p-3 text-center border border-slate-100">
                  <span className="text-lg sm:text-xl font-black text-slate-900 block">
                    {reviewsCount > 0 ? `${ratingAvg.toFixed(1)} ★` : 'Nuevo'}
                  </span>
                  <span className="text-[11px] font-bold text-slate-500">
                    {reviewsCount > 0
                      ? `${reviewsCount} ${reviewsCount === 1 ? 'opinión' : 'opiniones'}`
                      : 'Sin reseñas aún'}
                  </span>
                </div>

                <div className="bg-slate-50 rounded-2xl p-3 text-center border border-slate-100">
                  <span className="text-lg sm:text-xl font-black text-emerald-700 block">
                    {salesCount > 0 ? `+${salesCount}` : '0'}
                  </span>
                  <span className="text-[11px] font-bold text-slate-500">
                    {salesCount === 1 ? 'Venta concreta' : 'Ventas concretas'}
                  </span>
                </div>

                <div className="bg-slate-50 rounded-2xl p-3 text-center border border-slate-100">
                  <span className="text-lg sm:text-xl font-black text-[#1a237e] block">
                    {safeProducts.length}
                  </span>
                  <span className="text-[11px] font-bold text-slate-500">
                    {safeProducts.length === 1 ? 'Publicación' : 'Publicaciones'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 items-start">
          <aside className="lg:col-span-1 space-y-6">
            {isService && profProfile && (
              <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-3">
                <h2 className="text-base font-black text-slate-900 border-b border-slate-100 pb-3">
                  🎓 Respaldo Profesional
                </h2>
                {profProfile.profession && (
                  <p className="text-sm font-bold text-[#1a237e]">{profProfile.profession}</p>
                )}
                {profProfile.education && (
                  <p className="text-xs text-slate-600">
                    <span className="font-bold text-slate-800">Formación:</span>{' '}
                    {profProfile.education}
                  </p>
                )}
                {profProfile.experienceYears && (
                  <p className="text-xs text-slate-600">
                    <span className="font-bold text-slate-800">Experiencia:</span>{' '}
                    {profProfile.experienceYears} años
                  </p>
                )}
                {safeCertifications.length > 0 && (
                  <div className="pt-1">
                    <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                      Credenciales
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {safeCertifications.map((cert, idx) => (
                        <div
                          key={idx}
                          className="aspect-video bg-slate-100 rounded-lg overflow-hidden border border-slate-200"
                        >
                          <img
                            src={cert}
                            alt="Certificado"
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-3">
              <div className="flex items-center gap-2 text-[#1a237e] font-black text-sm">
                <span>🛡️</span>
                <span>Compra Protegida</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                Pagás dentro de Mission Vende y el dinero permanece resguardado en fideicomiso hasta
                que recibís tu compra conforme.
              </p>
              <p className="text-[11px] text-slate-400 font-bold">
                Comercio activo desde {new Date(store.createdAt).getFullYear()}
              </p>
            </div>

            {recentReviews.length > 0 && (
              <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
                <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                  Opiniones recientes
                </h2>
                <div className="space-y-3">
                  {recentReviews.slice(0, 4).map((rev) => (
                    <div
                      key={rev.id}
                      className="bg-slate-50 p-3.5 rounded-2xl border border-slate-100 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-slate-800 truncate">
                          {rev.reviewer?.name || 'Comprador'}
                        </span>
                        <span className="text-amber-500 text-xs font-bold shrink-0">
                          {'★'.repeat(rev.rating)}
                        </span>
                      </div>
                      {rev.comment && (
                        <p className="text-xs text-slate-600 italic line-clamp-3">
                          &quot;{rev.comment}&quot;
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>

          <section className="lg:col-span-3 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {isService ? 'Servicios Disponibles' : 'Catálogo de la Tienda'}
              </h2>
            </div>

            <StoreCatalogClient products={safeProducts} isService={isService} />
          </section>
        </div>
      </div>
    </main>
  );
}