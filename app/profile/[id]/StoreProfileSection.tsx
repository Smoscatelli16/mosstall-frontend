// app/profile/[id]/StoreProfileSection.tsx
import Link from 'next/link';
import ProductCard from '../../../components/ProductCard';
import StoreAvatar from '../../../components/StoreAvatar';

export type PublicStoreSummary = {
  id: string;
  name: string;
  description?: string | null;
  logoUrl?: string | null;
  type: string;
  isMerchantVerified?: boolean;
  ratingAverage?: number;
  totalReviews?: number;
  totalSales?: number;
  effectiveRatingAverage?: number;
  effectiveTotalReviews?: number;
  effectiveTotalSales?: number;
  completedProductSales?: number;
  completedServicesCount?: number;
  activeListingsCount?: number;
  address?: {
    city: string;
    province: string;
  } | null;
  products: any[];
};

export default function StoreProfileSection({ store }: { store: PublicStoreSummary }) {
  const isServiceStore = store.type === 'SERVICE_PROFESSIONAL';
  const storeProducts = Array.isArray(store.products) ? store.products : [];
  const displayedProducts = storeProducts.slice(0, 5);
  const remaining = Math.max(0, storeProducts.length - 5);

  const storeRating = Number(store.effectiveRatingAverage ?? store.ratingAverage ?? 0);
  const storeReviewsCount = Number(store.effectiveTotalReviews ?? store.totalReviews ?? 0);
  const storeSalesCount = Number(
    isServiceStore
      ? (store.completedServicesCount ?? store.effectiveTotalSales ?? 0)
      : (store.completedProductSales ?? store.effectiveTotalSales ?? store.totalSales ?? 0)
  );
  const activeListingsCount = Number(store.activeListingsCount ?? storeProducts.length);
  const storeLocation = store.address
    ? `${store.address.city}, ${store.address.province}`
    : 'Misiones, Argentina';

  const storeHref = `/tienda/${encodeURIComponent(store.id)}`;

  return (
    <article className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
      {/* Cabecera de Tienda Individual */}
      <div className="relative overflow-hidden">
        <div
          className={`absolute inset-0 bg-gradient-to-r ${
            store.type === 'PRODUCT_STORE'
              ? 'from-[#1a237e] via-blue-800 to-indigo-900'
              : isServiceStore
                ? 'from-slate-800 via-gray-800 to-[#1a237e]'
                : 'from-[#311b92] via-purple-800 to-[#1a237e]'
          }`}
        />
        <div className="relative z-10 p-5 md:p-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <StoreAvatar
              logoUrl={store.logoUrl}
              name={store.name}
              size="md"
              shape="rounded"
              className="border-2 border-white/80 shadow-md shrink-0"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="text-[10px] font-black text-white/90 bg-white/15 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                  {store.type === 'PRODUCT_STORE' && '🛍️ Tienda de Productos'}
                  {isServiceStore && '🛠️ Servicios Profesionales'}
                  {store.type === 'DIGITAL_CREATOR' && '💻 Creador Digital'}
                </span>
                {store.isMerchantVerified && (
                  <span className="text-[10px] font-black text-emerald-100 bg-emerald-500/30 border border-emerald-300/40 px-2 py-0.5 rounded-full">
                    ✓ Verificada
                  </span>
                )}
              </div>
              <h3 className="text-xl md:text-2xl font-black text-white tracking-tight truncate">
                {store.name}
              </h3>
              <p className="text-xs text-blue-100/90 font-medium mt-0.5">📍 {storeLocation}</p>
            </div>
          </div>

          <Link
            href={storeHref}
            className="shrink-0 bg-white hover:bg-slate-100 text-[#1a237e] px-5 py-2.5 rounded-xl font-black text-xs sm:text-sm transition-all flex items-center gap-1.5 shadow-sm"
          >
            <span>{isServiceStore ? 'Ver servicios' : 'Visitar tienda'}</span>
            <span>→</span>
          </Link>
        </div>
      </div>

      {/* Métricas Individuales de la Tienda */}
      <div className="grid grid-cols-3 divide-x divide-slate-100 border-b border-slate-100 bg-slate-50/70">
        <div className="p-3.5 text-center">
          <span className="text-sm sm:text-base font-black text-slate-900 block">
            {storeReviewsCount > 0 ? `${storeRating.toFixed(1)} ★` : 'Nuevo'}
          </span>
          <span className="text-[11px] font-semibold text-slate-500">
            {storeReviewsCount > 0
              ? `${storeReviewsCount} ${storeReviewsCount === 1 ? 'reseña' : 'reseñas'}`
              : 'Sin reseñas'}
          </span>
        </div>

        <div className="p-3.5 text-center">
          <span className="text-sm sm:text-base font-black text-emerald-700 block">
            {storeSalesCount > 0 ? `+${storeSalesCount}` : '0'}
          </span>
          <span className="text-[11px] font-semibold text-slate-500">
            {isServiceStore
              ? storeSalesCount === 1
                ? 'Servicio brindado'
                : 'Servicios brindados'
              : storeSalesCount === 1
                ? 'Venta concretada'
                : 'Ventas concretadas'}
          </span>
        </div>

        <div className="p-3.5 text-center">
          <span className="text-sm sm:text-base font-black text-[#1a237e] block">
            {activeListingsCount}
          </span>
          <span className="text-[11px] font-semibold text-slate-500">
            {isServiceStore
              ? activeListingsCount === 1
                ? 'Servicio activo'
                : 'Servicios activos'
              : activeListingsCount === 1
                ? 'Publicación'
                : 'Publicaciones'}
          </span>
        </div>
      </div>

      {/* Catálogo de esta Tienda */}
      <div className="p-5">
        {store.description && (
          <p className="text-xs text-slate-600 font-medium mb-4 line-clamp-2">
            {store.description}
          </p>
        )}

        {displayedProducts.length === 0 ? (
          <div className="text-center py-8 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            <p className="text-xs font-bold text-slate-500">
              Sin publicaciones activas en esta tienda por el momento.
            </p>
          </div>
        ) : (
          <div className="flex overflow-x-auto pb-2 gap-4 snap-x snap-mandatory scrollbar-hide">
            {displayedProducts.map((prod) => (
              <div key={prod.id} className="min-w-[240px] max-w-[240px] snap-start shrink-0">
                <ProductCard product={prod} />
              </div>
            ))}

            {remaining > 0 && (
              <Link
                href={storeHref}
                className="min-w-[220px] max-w-[220px] snap-start shrink-0 border-2 border-dashed border-[#1a237e]/30 rounded-2xl flex flex-col items-center justify-center bg-[#1a237e]/5 hover:bg-[#1a237e]/10 transition-all text-[#1a237e] p-4 text-center"
              >
                <span className="text-2xl mb-2">➕</span>
                <span className="font-black text-base">
                  +{remaining} {isServiceStore ? 'servicios' : 'productos'}
                </span>
                <span className="text-xs font-bold text-[#1a237e]/75 mt-1">
                  Ver catálogo completo
                </span>
              </Link>
            )}
          </div>
        )}
      </div>
    </article>
  );
}