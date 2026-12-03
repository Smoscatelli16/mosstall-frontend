// app/product/[productId]/ProductDetailClient.tsx
"use client";

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import ConfirmActionModal from '../../../components/ConfirmActionModal';
import StoreAvatar from '../../../components/StoreAvatar';
import ProductGallery from './ProductGallery';
import ProductQuestionsSection from './ProductQuestionsSection';
import { useProductTelemetry } from './useProductTelemetry';
import {
  CategoryBreadcrumbItem,
  Product,
  ProductDetailClientProps,
  TransactionResponse,
} from './types';
import { CurrencyCode, formatProductPrice } from '../../../lib/currency';
import {
  DeliveryMode,
  buildWhatsAppDirectUrl,
  isClassifiedListing,
} from '../../../lib/categoryTree';
import { API_BASE, authFetch, getAccessToken, getStoredUser } from '../../../lib/authSession';

type PendingPurchaseAction = 'PURCHASE' | 'CONTACT' | null;

const MAX_QUANTITY_PER_ORDER = 20;

const getCurrentUserIdSafe = (): string | null => {
  if (typeof window === 'undefined') return null;
  const stored = getStoredUser();
  if (stored?.id) return stored.id;
  const token = getAccessToken();
  if (!token) return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(atob(parts[1]));
    return payload.userId || null;
  } catch {
    return null;
  }
};

const resolveBreadcrumbs = (product: Product): CategoryBreadcrumbItem[] => {
  if (Array.isArray(product.categoryBreadcrumb) && product.categoryBreadcrumb.length > 0) {
    return product.categoryBreadcrumb;
  }
  const items: CategoryBreadcrumbItem[] = [];
  if (product.category?.parent?.parent) {
    items.push({
      id: product.category.parent.parent.id,
      name: product.category.parent.parent.name,
      slug: product.category.parent.parent.slug,
      level: product.category.parent.parent.level || 1,
    });
  }
  if (product.category?.parent) {
    items.push({
      id: product.category.parent.id,
      name: product.category.parent.name,
      slug: product.category.parent.slug,
      level: product.category.parent.level || 2,
    });
  }
  if (product.category?.name) {
    items.push({
      id: product.category.id || product.categoryId || '',
      name: product.category.name,
      slug: product.category.slug || '',
      level: product.category.level || 3,
    });
  }
  return items;
};

const getDeliveryCopy = (
  mode: DeliveryMode | undefined,
  location: string
): { title: string; subtitle: string; icon: string } => {
  if (mode === 'DELIVERY_ONLY') {
    return {
      icon: '🚚',
      title: 'Envío a domicilio con Neo Mandados',
      subtitle: `Cotización automática por distancia en ${location} al finalizar la compra.`,
    };
  }
  if (mode === 'PICKUP_ONLY') {
    return {
      icon: '🏪',
      title: 'Retiro en domicilio / local del vendedor',
      subtitle: `Coordinás día y horario de retiro en ${location} dentro del chat de operación.`,
    };
  }
  return {
    icon: '🚚',
    title: 'Envío local con Neo Mandados o retiro en comercio',
    subtitle: `Cotización automática por distancia en ${location} al finalizar la compra.`,
  };
};

export default function ProductDetailClient({ initialProduct, productId }: ProductDetailClientProps) {
  const router = useRouter();
  const reviewsSectionRef = useRef<HTMLDivElement>(null);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [product, setProduct] = useState<Product | null>(initialProduct);
  const [loading, setLoading] = useState(!initialProduct);
  const [error, setError] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(
    initialProduct?.images && initialProduct.images.length > 0 ? initialProduct.images[0] : null
  );
  const [quantity, setQuantity] = useState<number>(1);

  const [purchaseMessage, setPurchaseMessage] = useState('');
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingPurchaseAction>(null);

  useProductTelemetry(productId, product);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setCurrentUserId(getCurrentUserIdSafe());
    setQuantity(1);

    if (initialProduct || !productId) return;

    const controller = new AbortController();

    const fetchAndSetProduct = async () => {
      try {
        setLoading(true);
        setError(null);
        setPurchaseMessage('');

        const response = await fetch(`${API_BASE}/products/${encodeURIComponent(productId)}`, {
          signal: controller.signal,
        });

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.error || 'No se pudo encontrar el producto.');
        }

        const data: Product = await response.json();
        setProduct(data);

        if (data.images && data.images.length > 0) {
          setSelectedImage(data.images[0]);
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          setError(err.message);
        }
      } finally {
        setLoading(false);
      }
    };

    void fetchAndSetProduct();
    return () => controller.abort();
  }, [productId, initialProduct]);

  const scrollToReviews = () => {
    reviewsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const maxOrderQuantity = product
    ? product.type === 'PRODUCTO'
      ? Math.max(1, Math.min(Number(product.stock) || 1, MAX_QUANTITY_PER_ORDER))
      : 1
    : 1;

  const safeQuantity = Math.max(1, Math.min(quantity, maxOrderQuantity));

  const requestPurchase = () => {
    if (isPurchasing || isRedirecting) return;
    if (!getAccessToken()) {
      setPurchaseMessage('Error: Debes iniciar sesión para continuar.');
      return;
    }
    setPurchaseMessage('');
    setPendingAction('PURCHASE');
  };

  const executePurchase = () => {
    setPendingAction(null);
    setIsRedirecting(true);
    setPurchaseMessage('Abriendo checkout...');
    const targetUrl =
      safeQuantity > 1
        ? `/checkout/${encodeURIComponent(productId)}?quantity=${safeQuantity}`
        : `/checkout/${encodeURIComponent(productId)}`;
    router.push(targetUrl);
  };

  const requestContact = () => {
    if (!getAccessToken()) {
      setPurchaseMessage('Error: Debes iniciar sesión para contratar un servicio.');
      router.push('/login');
      return;
    }
    setPurchaseMessage('');
    setPendingAction('CONTACT');
  };

  const executeContact = async () => {
    if (!getAccessToken()) {
      setPendingAction(null);
      router.push('/login');
      return;
    }

    setPendingAction(null);
    setIsPurchasing(true);
    setPurchaseMessage('Enviando solicitud de trabajo...');

    try {
      const response = await authFetch(`${API_BASE}/transactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId }),
      });
      const data: TransactionResponse = await response.json().catch(() => ({ id: '' }));

      if (response.ok) {
        setPurchaseMessage('✅ ¡Solicitud enviada con éxito! Redirigiendo a tu panel...');
        setIsRedirecting(true);
        redirectTimerRef.current = setTimeout(() => router.push('/dashboard'), 1500);
      } else {
        setPurchaseMessage(`Error: ${data.error || 'Error al contratar.'}`);
        setIsPurchasing(false);
      }
    } catch {
      setPurchaseMessage('Error de conexión.');
      setIsPurchasing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
        <div className="flex items-center justify-center h-[calc(100vh-56px)]">
          <p className="text-lg text-[#1a237e] font-bold animate-pulse">Cargando producto...</p>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
        <div className="flex flex-col items-center justify-center h-[calc(100vh-56px)] gap-3">
          <p className="text-xl text-[#d50000] font-bold">{error || 'Producto no encontrado'}</p>
          <Link href="/" className="text-[#1a237e] hover:underline font-semibold text-sm">
            Volver al inicio
          </Link>
        </div>
      </div>
    );
  }

  const productCurrency: CurrencyCode = product.currency === 'USD' ? 'USD' : 'ARS';
  const isUsd = productCurrency === 'USD';
  const showPrice = product.price > 0;
  const isService = product.type === 'SERVICIO';
  const isPhysicalProduct = product.type === 'PRODUCTO';
  const priceDisplay = showPrice
    ? formatProductPrice(product.price, productCurrency)
    : isService
      ? 'A Cotizar'
      : 'GRATIS';

  const hasSpecs = Boolean(
    product.brand ||
      product.model ||
      product.year ||
      (product.mileage !== null && product.mileage !== undefined)
  );

  const breadcrumbs = resolveBreadcrumbs(product);
  const isClassified = isClassifiedListing({
    type: product.type,
    price: product.price,
    categorySlugOrName: product.category?.slug || product.category?.name,
    breadcrumbSlugsOrNames: breadcrumbs.map((b) => b.slug || b.name),
    hasVehicleSpecs: hasSpecs,
  });

  const canBuyDirectly =
    !isClassified &&
    (product.type === 'PRODUCTO' || product.type === 'INFOPRODUCTO') &&
    product.price > 0;
  const isOwner = currentUserId === product.store?.owner?.id;
  const showQuantitySelector =
    !isOwner &&
    product.status === 'DISPONIBLE' &&
    isPhysicalProduct &&
    canBuyDirectly &&
    maxOrderQuantity > 1;

  const subtotalForModal = showPrice
    ? formatProductPrice(product.price * safeQuantity, productCurrency)
    : priceDisplay;

  const visibleStoreName = product.store?.name || product.store?.owner?.name || 'Tienda Oficial';
  const storeLogoUrl = product.store?.logoUrl;
  const storeId = product.store?.id || product.storeId;
  const storeLocation = product.store?.address
    ? `${product.store.address.city}, ${product.store.address.province}`
    : 'Posadas, Misiones';

  const conditionLabel =
    product.condition === 'NUEVO'
      ? 'Nuevo'
      : product.condition === 'USADO'
        ? 'Usado'
        : isService
          ? 'Servicio profesional'
          : 'Infoproducto digital';

  const soldCount = Number(product.soldCount || 0);
  const storeTotalSales = Number(product.store?.totalSales || 0);
  const ratingAverage = Number(product.store?.ratingAverage || 0);
  const totalReviews = Number(product.store?.totalReviews || 0);
  const sellerReviews = product.store?.owner?.reviewsReceived || [];

  const publicUrl = `https://mosstall-frontend.vercel.app/product/${product.id}`;
  const whatsAppUrl = buildWhatsAppDirectUrl({
    rawPhone: product.store?.contactPhone,
    productTitle: product.title,
    formattedPrice: priceDisplay,
    productUrl: publicUrl,
  });

  const deliveryCopy = getDeliveryCopy(product.deliveryMode, storeLocation);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-16">
      <main className="container mx-auto px-4 py-4 md:py-6 max-w-6xl">
        {/* Breadcrumb Multinivel Clickeable */}
        <nav
          aria-label="Categoría del producto"
          className="text-xs text-slate-500 mb-3 flex items-center gap-1.5 font-medium overflow-x-auto whitespace-nowrap pb-1"
        >
          <Link href="/" className="hover:text-[#1a237e] transition-colors">
            Inicio
          </Link>
          {breadcrumbs.length > 0 ? (
            breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              const href = crumb.id ? `/?categoryId=${encodeURIComponent(crumb.id)}` : '/';
              return (
                <span key={`${crumb.id}-${idx}`} className="inline-flex items-center gap-1.5">
                  <span className="text-slate-300">›</span>
                  <Link
                    href={href}
                    className={`transition-colors hover:text-[#1a237e] ${
                      isLast ? 'text-[#1a237e] font-bold' : 'text-slate-500'
                    }`}
                  >
                    {crumb.name}
                  </Link>
                </span>
              );
            })
          ) : (
            <>
              <span className="text-slate-300">›</span>
              <span className="text-[#1a237e] font-bold">Otros</span>
            </>
          )}
          {product.suggestedCategory && (
            <span className="text-slate-400 italic ml-1">({product.suggestedCategory})</span>
          )}
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <ProductGallery
            images={product.images}
            title={product.title}
            selectedImage={selectedImage}
            onSelectImage={setSelectedImage}
          />

          <div className="lg:col-span-6 space-y-4">
            <div className="bg-white p-5 lg:p-7 rounded-2xl shadow-sm border border-slate-200">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500 font-semibold mb-2.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-2.5 py-0.5 rounded-md text-[11px] font-black border ${
                      product.condition === 'NUEVO'
                        ? 'bg-indigo-50 text-[#1a237e] border-indigo-200'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {conditionLabel}
                  </span>

                  {!isClassified && (soldCount > 0 || storeTotalSales > 0) && (
                    <>
                      <span className="text-slate-300">|</span>
                      <span className="text-slate-600 font-bold">
                        +{soldCount > 0 ? soldCount : storeTotalSales} vendidos
                      </span>
                    </>
                  )}
                  {isClassified && (
                    <>
                      <span className="text-slate-300">|</span>
                      <span className="text-indigo-700 font-bold">Trato directo</span>
                    </>
                  )}
                </div>

                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
                    product.status === 'DISPONIBLE'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}
                >
                  {product.status}
                </span>
              </div>

              <h1 className="text-xl sm:text-2xl md:text-[26px] font-black text-slate-900 mb-2 leading-snug tracking-tight">
                {product.title}
              </h1>

              <div className="mb-4">
                {totalReviews > 0 ? (
                  <button
                    type="button"
                    onClick={scrollToReviews}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#1a237e] transition-colors cursor-pointer"
                  >
                    <span className="text-slate-900 font-black">{ratingAverage.toFixed(1)}</span>
                    <span className="text-[#1a237e] tracking-tighter text-sm">
                      {'★'.repeat(Math.round(ratingAverage))}
                      <span className="text-slate-300">
                        {'★'.repeat(5 - Math.round(ratingAverage))}
                      </span>
                    </span>
                    <span className="text-slate-500">({totalReviews})</span>
                  </button>
                ) : (
                  <span className="text-xs font-medium text-slate-400">Sin calificaciones aún</span>
                )}
              </div>

              <div className="pb-4 mb-4 border-b border-slate-100">
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <span className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
                    {priceDisplay}
                  </span>
                  {isService && showPrice && (
                    <span className="text-slate-500 text-xs font-semibold">/ estimado</span>
                  )}
                  {isUsd && showPrice && (
                    <span className="px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase bg-emerald-50 text-emerald-800 border border-emerald-200">
                      Dólares (USD)
                    </span>
                  )}
                </div>

                {!isClassified && !isUsd && showPrice && (
                  <p className="text-xs text-emerald-700 font-bold mt-1.5 flex items-center gap-1.5">
                    <span>🛡️</span>
                    <span>Pagás con Compra Protegida en Fideicomiso Mission Vende</span>
                  </p>
                )}
              </div>

              <div className="space-y-2.5 mb-5">
                {isClassified ? (
                  <div className="flex items-start gap-2.5 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
                    <span className="text-base leading-none mt-0.5">📍</span>
                    <div>
                      <p className="font-bold text-slate-900">Ubicación: {storeLocation}</p>
                      <p className="text-slate-500 font-medium mt-0.5">
                        Coordiná visita, documentación o presupuesto directamente con el vendedor.
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    {isPhysicalProduct && (
                      <div className="flex items-start gap-2.5 text-xs">
                        <span className="text-base leading-none mt-0.5">{deliveryCopy.icon}</span>
                        <div>
                          <p className="font-bold text-slate-800">{deliveryCopy.title}</p>
                          <p className="text-slate-500 font-medium">{deliveryCopy.subtitle}</p>
                        </div>
                      </div>
                    )}

                    {isPhysicalProduct && product.status === 'DISPONIBLE' && (
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-black text-slate-900">Stock disponible:</span>
                        <span className="text-slate-600 font-bold">
                          {product.stock === 1
                            ? '¡Última unidad disponible!'
                            : `${product.stock} unidades disponibles`}
                        </span>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Selector de Cantidad (Task 64B.2 — solo productos físicos comprables con stock > 1) */}
              {showQuantitySelector && (
                <div className="mb-5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-black text-slate-900">Cantidad</p>
                    <p className="text-[11px] text-slate-500 font-medium">
                      Hasta {maxOrderQuantity} {maxOrderQuantity === 1 ? 'unidad' : 'unidades'} por
                      compra
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="inline-flex items-center bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                      <button
                        type="button"
                        onClick={() => setQuantity((prev) => Math.max(1, prev - 1))}
                        disabled={safeQuantity <= 1}
                        aria-label="Disminuir cantidad"
                        className="w-9 h-9 flex items-center justify-center text-base font-black text-[#1a237e] hover:bg-indigo-50 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                      >
                        −
                      </button>
                      <span className="w-10 text-center text-sm font-black text-slate-900 select-none">
                        {safeQuantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity((prev) => Math.min(maxOrderQuantity, prev + 1))}
                        disabled={safeQuantity >= maxOrderQuantity}
                        aria-label="Aumentar cantidad"
                        className="w-9 h-9 flex items-center justify-center text-base font-black text-[#1a237e] hover:bg-indigo-50 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {safeQuantity > 1 && showPrice && (
                    <div className="w-full pt-2 border-t border-slate-200/80 flex items-center justify-between text-xs">
                      <span className="text-slate-600 font-semibold">
                        Subtotal ({safeQuantity} unidades)
                      </span>
                      <span className="font-black text-[#1a237e]">{subtotalForModal}</span>
                    </div>
                  )}
                </div>
              )}

              {hasSpecs && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 mb-5">
                  {product.brand && (
                    <div className="flex flex-col">
                      <span className="text-[10px] text-slate-500 uppercase font-bold">Marca</span>
                      <span className="text-slate-900 text-sm font-semibold">{product.brand}</span>
                    </div>
                  )}
                  {product.model && (
                    <div className="flex flex-col">
                      <span className="text-[10px] text-slate-500 uppercase font-bold">Modelo</span>
                      <span className="text-slate-900 text-sm font-semibold">{product.model}</span>
                    </div>
                  )}
                  {product.year && (
                    <div className="flex flex-col">
                      <span className="text-[10px] text-slate-500 uppercase font-bold">Año</span>
                      <span className="text-slate-900 text-sm font-semibold">{product.year}</span>
                    </div>
                  )}
                  {typeof product.mileage === 'number' && (
                    <div className="flex flex-col">
                      <span className="text-[10px] text-slate-500 uppercase font-bold">KM</span>
                      <span className="text-slate-900 text-sm font-semibold">
                        {product.mileage.toLocaleString('es-AR')}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {isOwner ? (
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 text-center mb-5 space-y-2">
                  <p className="text-[#1a237e] font-black text-sm">Esta es tu publicación</p>
                  <p className="text-xs text-[#1a237e]/75 font-medium">
                    No puedes comprar tu propio producto.
                  </p>
                  <Link
                    href={`/product/${product.id}/edit`}
                    className="inline-block px-4 py-1.5 rounded-lg bg-[#1a237e] text-white text-xs font-black hover:bg-[#121858]"
                  >
                    ✏️ Editar publicación
                  </Link>
                </div>
              ) : (
                product.status === 'DISPONIBLE' && (
                  <div className="space-y-2.5 mb-5">
                    {isClassified ? (
                      <>
                        {whatsAppUrl ? (
                          <a
                            href={whatsAppUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black py-3.5 px-4 rounded-xl text-base shadow-md shadow-emerald-600/20 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                          >
                            <span>💬</span>
                            <span>Contactar por WhatsApp</span>
                          </a>
                        ) : (
                          <a
                            href="#preguntas-publicacion"
                            className="w-full bg-[#1a237e] hover:bg-[#121858] text-white font-black py-3.5 px-4 rounded-xl text-base shadow-md transition-all flex items-center justify-center gap-2"
                          >
                            <span>💬</span>
                            <span>Consultar al vendedor abajo</span>
                          </a>
                        )}

                        {isService && (
                          <button
                            type="button"
                            onClick={requestContact}
                            disabled={isPurchasing || isRedirecting}
                            className="w-full bg-white hover:bg-indigo-50 text-[#1a237e] border border-[#1a237e]/30 font-bold py-2.5 rounded-xl text-xs transition-colors"
                          >
                            {isRedirecting
                              ? 'Enviando...'
                              : 'Abrir solicitud en el chat interno de Mission Vende'}
                          </button>
                        )}
                      </>
                    ) : canBuyDirectly ? (
                      <button
                        type="button"
                        onClick={requestPurchase}
                        disabled={isPurchasing || isRedirecting}
                        className="w-full bg-[#1a237e] hover:bg-[#121858] text-white font-black py-3.5 rounded-xl text-base shadow-md shadow-[#1a237e]/20 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-wait"
                      >
                        {isRedirecting
                          ? 'Redirigiendo...'
                          : isUsd
                            ? 'Acordar pago / Contactar al vendedor'
                            : safeQuantity > 1
                              ? `Comprar ${safeQuantity} unidades ahora`
                              : 'Comprar ahora'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={requestContact}
                        disabled={isPurchasing || isRedirecting}
                        className="w-full bg-[#1a237e] hover:bg-[#121858] text-white font-black py-3.5 rounded-xl text-base shadow-md shadow-[#1a237e]/20 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-wait"
                      >
                        {isRedirecting ? 'Enviando...' : 'Contratar servicio'}
                      </button>
                    )}

                    {purchaseMessage && (
                      <div
                        className={`p-3 rounded-xl text-xs font-bold text-center ${
                          purchaseMessage.includes('Error')
                            ? 'bg-red-50 text-[#d50000] border border-red-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        {purchaseMessage}
                      </div>
                    )}
                  </div>
                )
              )}

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <StoreAvatar
                      logoUrl={storeLogoUrl}
                      name={visibleStoreName}
                      size="md"
                      shape="rounded"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Link
                          href={
                            storeId ? `/tienda/${storeId}` : `/profile/${product.store?.owner?.id}`
                          }
                          className="text-slate-900 font-black text-sm sm:text-base hover:text-[#1a237e] transition-colors truncate"
                        >
                          {visibleStoreName}
                        </Link>
                        {product.store?.isMerchantVerified && (
                          <span className="text-[10px] font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full shrink-0">
                            ✓ Verificada
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 font-medium truncate">
                        📍 {storeLocation}
                        {storeTotalSales > 0 ? ` · +${storeTotalSales} ventas` : ''}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  {storeId && (
                    <Link
                      href={`/tienda/${storeId}`}
                      className="flex-1 text-center py-2.5 px-3 rounded-xl bg-white hover:bg-indigo-50 border border-slate-200 hover:border-[#1a237e]/40 text-[#1a237e] font-black text-xs transition-colors"
                    >
                      🏪 Visitar tienda
                    </Link>
                  )}
                  {product.store?.owner?.id && (
                    <Link
                      href={`/profile/${product.store.owner.id}`}
                      className="py-2.5 px-3.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 font-bold text-xs transition-colors shrink-0"
                    >
                      Ver titular
                    </Link>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-white p-5 lg:p-6 rounded-2xl shadow-sm border border-slate-200">
              <h2 className="text-base font-black text-slate-900 mb-2.5">Descripción</h2>
              <p className="text-slate-700 leading-relaxed whitespace-pre-line text-sm">
                {product.description}
              </p>
            </div>
          </div>
        </div>

        <div id="preguntas-publicacion">
          <ProductQuestionsSection
            productId={productId}
            questions={product.questions}
            visibleStoreName={visibleStoreName}
            isOwner={isOwner}
            currentUserId={currentUserId}
          />
        </div>

        <div
          ref={reviewsSectionRef}
          id="opiniones-tienda"
          className="mt-8 bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-slate-200"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-lg font-black text-slate-900">
                Opiniones sobre {visibleStoreName}
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                Calificaciones verificadas de compradores en Mission Vende
              </p>
            </div>
            {totalReviews > 0 && (
              <div className="flex items-center gap-2 bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-200/80">
                <span className="text-xl font-black text-slate-900">
                  {ratingAverage.toFixed(1)}
                </span>
                <span className="text-amber-500 text-sm">
                  {'★'.repeat(Math.round(ratingAverage))}
                </span>
                <span className="text-xs text-slate-500 font-bold">
                  ({totalReviews} {totalReviews === 1 ? 'opinión' : 'opiniones'})
                </span>
              </div>
            )}
          </div>

          {sellerReviews.length === 0 ? (
            <p className="text-sm text-slate-500 font-medium py-4 text-center">
              Este comercio aún no recibió reseñas escritas.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sellerReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-slate-900">
                      {rev.reviewer?.name || 'Comprador verificado'}
                    </span>
                    <span className="text-amber-500 text-xs font-bold">
                      {'★'.repeat(rev.rating)}
                    </span>
                  </div>
                  {rev.comment && (
                    <p className="text-xs text-slate-600 leading-relaxed">
                      &quot;{rev.comment}&quot;
                    </p>
                  )}
                  <p className="text-[10px] text-slate-400 font-semibold">
                    {new Date(rev.createdAt).toLocaleDateString('es-AR')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <ConfirmActionModal
          isOpen={pendingAction === 'PURCHASE'}
          title={isUsd ? 'Acordar operación en Dólares (USD)' : 'Confirmar compra'}
          description={
            isUsd
              ? 'Esta publicación está expresada en dólares (U$S). En el siguiente paso podrás iniciar el acuerdo directo con el vendedor sin recargos cambiarios.'
              : 'Tu operación queda protegida por el Fideicomiso de Mission Vende y el cobro se realiza recién al confirmar el medio de pago.'
          }
          confirmLabel={isUsd ? 'Continuar al acuerdo' : 'Confirmar'}
          cancelLabel="Cancelar"
          summary={{
            title: safeQuantity > 1 ? `${safeQuantity}x ${product.title}` : product.title,
            subtitle: `Vendido por ${visibleStoreName}`,
            price: subtotalForModal,
            image: selectedImage,
          }}
          isLoading={isRedirecting}
          onConfirm={executePurchase}
          onCancel={() => setPendingAction(null)}
        />

        <ConfirmActionModal
          isOpen={pendingAction === 'CONTACT'}
          title="Confirmar solicitud de servicio"
          description="Se enviará tu solicitud al prestador y podrás coordinar los detalles desde tu panel de operaciones."
          confirmLabel="Confirmar Solicitud"
          cancelLabel="Cancelar"
          summary={{
            title: product.title,
            subtitle: `Prestador: ${visibleStoreName}`,
            price: priceDisplay,
            image: selectedImage,
          }}
          isLoading={isPurchasing}
          onConfirm={executeContact}
          onCancel={() => setPendingAction(null)}
        />
      </main>
    </div>
  );
}