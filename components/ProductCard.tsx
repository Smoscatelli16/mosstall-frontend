// components/ProductCard.tsx
import Link from 'next/link';
import { CurrencyCode, formatProductPrice } from '../lib/currency';

type ProductCreator = { name: string | null };
type ProductStore = {
  id: string;
  name: string;
  logoUrl?: string | null;
  type?: string;
  ownerId?: string;
};
type ListingType = 'PRODUCTO' | 'SERVICIO' | 'INFOPRODUCTO';

type Product = {
  id: string;
  title: string;
  description: string;
  price: number;
  currency?: CurrencyCode;
  createdAt: string;
  store?: ProductStore | null;
  creator?: ProductCreator | null;
  type: ListingType;
  status: string;
  images: string[];
  condition?: 'NUEVO' | 'USADO' | null;
  brand?: string | null;
  model?: string | null;
  year?: number | null;
  mileage?: number | null;
};

const FORTY_EIGHT_HOURS_MS = 48 * 60 * 60 * 1000;

const isRecentlyPublished = (createdAt?: string): boolean => {
  if (!createdAt) return false;
  const createdTs = new Date(createdAt).getTime();
  if (!Number.isFinite(createdTs)) return false;
  const ageMs = Date.now() - createdTs;
  return ageMs >= 0 && ageMs <= FORTY_EIGHT_HOURS_MS;
};

const getSafeImageUrl = (rawUrl?: string | null): string | null => {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (/^https?:\/\/.+/i.test(trimmed) || /^\/[^/]/.test(trimmed)) {
    return trimmed;
  }
  return null;
};

export default function ProductCard({ product }: { product: Product }) {
  const showPrice = product.price > 0;
  const isService = product.type === 'SERVICIO';

  let priceDisplay: string;
  if (showPrice) {
    priceDisplay = formatProductPrice(product.price, product.currency);
  } else if (isService) {
    priceDisplay = 'A Cotizar';
  } else {
    priceDisplay = 'GRATIS';
  }

  const typeIcon =
    product.type === 'SERVICIO' ? '🛠️' : product.type === 'INFOPRODUCTO' ? '📂' : '📦';
  const hasVehicleSpecs = product.brand || product.model || product.year;
  const mainImage =
    Array.isArray(product.images) && product.images.length > 0
      ? getSafeImageUrl(product.images[0])
      : null;
  const sellerDisplayName = product.store?.name || product.creator?.name || 'Tienda Oficial';
  const isRecentBadgeVisible = isRecentlyPublished(product.createdAt);

  return (
    <Link
      href={`/product/${product.id}`}
      className="block rounded-2xl bg-white shadow-sm overflow-hidden border border-slate-200 hover:border-[#1a237e] transition-all duration-300 hover:shadow-xl hover:-translate-y-1 active:scale-[0.98] active:opacity-90 flex flex-col h-full group cursor-pointer"
    >
      {/* Contenedor de Imagen optimizado para 4G móvil (Task 67.5) */}
      <div className="aspect-[4/3] sm:aspect-auto sm:h-52 bg-slate-50 flex items-center justify-center relative shrink-0 overflow-hidden">
        {mainImage ? (
          <img
            src={mainImage}
            alt={product.title}
            loading="lazy"
            decoding="async"
            fetchPriority="low"
            className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
          />
        ) : (
          <span className="text-4xl filter grayscale opacity-20 text-black">{typeIcon}</span>
        )}

        {/* Insignia temporal de novedad: estrictamente primeras 48 horas desde createdAt */}
        {isRecentBadgeVisible && (
          <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white rounded-md shadow-sm bg-[#d50000] z-10">
            RECIÉN AGREGADO
          </span>
        )}

        {product.currency === 'USD' && showPrice && (
          <span className="absolute top-2.5 right-2.5 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md shadow-xs z-10">
            USD
          </span>
        )}
      </div>

      {/* Información del Producto */}
      <div className="p-4 flex flex-col grow">
        <div className="mb-1.5">
          <span
            className={`text-xl sm:text-2xl font-black tracking-tight ${
              showPrice ? 'text-[#1a237e]' : 'text-slate-900'
            }`}
          >
            {priceDisplay}
          </span>
        </div>

        <h3
          className="text-sm font-bold text-slate-900 mb-1 leading-snug line-clamp-2 group-hover:text-[#d50000] transition-colors"
          title={product.title}
        >
          {product.title}
        </h3>

        {hasVehicleSpecs && (
          <div className="flex flex-wrap gap-2 text-xs font-semibold text-slate-500 mt-1.5 bg-slate-100 px-2 py-0.5 rounded-md w-fit">
            {product.year && <span>{product.year}</span>}
            {product.mileage !== null && product.mileage !== undefined && (
              <span>• {product.mileage.toLocaleString('es-AR')} km</span>
            )}
          </div>
        )}

        {/* Footer con Nombre Real de la Tienda */}
        <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between">
          <span className="text-xs text-slate-500 font-semibold truncate w-full text-left">
            Vendedor: <span className="text-slate-900 font-bold">{sellerDisplayName}</span>
          </span>
        </div>
      </div>
    </Link>
  );
}