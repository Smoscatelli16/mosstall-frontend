// app/product/[productId]/ProductDetailClient.tsx
"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import ConfirmActionModal from '../../../components/ConfirmActionModal';
import StoreAvatar from '../../../components/StoreAvatar';
import ProductGallery from './ProductGallery';
import ProductQuestionsSection from './ProductQuestionsSection';
import { useProductTelemetry } from './useProductTelemetry';
import { Product, ProductDetailClientProps, TransactionResponse } from './types';
import { CurrencyCode, formatProductPrice } from '../../../lib/currency';

type PendingPurchaseAction = 'PURCHASE' | 'CONTACT' | null;

const getUserIdFromToken = () => {
  if (typeof window === 'undefined') return null;
  const token = localStorage.getItem('token');
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.userId;
  } catch {
    return null;
  }
};

export default function ProductDetailClient({ initialProduct, productId }: ProductDetailClientProps) {
  const router = useRouter();

  const [product, setProduct] = useState<Product | null>(initialProduct);
  const [loading, setLoading] = useState(!initialProduct);
  const [error, setError] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(
    initialProduct?.images && initialProduct.images.length > 0 ? initialProduct.images[0] : null
  );

  const [purchaseMessage, setPurchaseMessage] = useState('');
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingPurchaseAction>(null);

  useProductTelemetry(productId, product);

  useEffect(() => {
    setCurrentUserId(getUserIdFromToken());

    if (initialProduct || !productId) return;

    const fetchAndSetProduct = async () => {
      try {
        setLoading(true);
        setError(null);
        setPurchaseMessage('');

        const response = await fetch(
          `https://mosstall-desa-production.up.railway.app/api/products/${productId}`
        );

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || 'No se pudo encontrar el producto.');
        }

        const data: Product = await response.json();
        setProduct(data);

        if (data.images && data.images.length > 0) {
          setSelectedImage(data.images[0]);
        }
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    void fetchAndSetProduct();
  }, [productId, initialProduct]);

  const requestPurchase = () => {
    if (isPurchasing || isRedirecting) return;
    const token = localStorage.getItem('token');
    if (!token) {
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
    router.push(`/checkout/${productId}`);
  };

  const requestContact = () => {
    const token = localStorage.getItem('token');
    if (!token) {
      setPurchaseMessage('Error: Debes iniciar sesión para contratar un servicio.');
      router.push('/login');
      return;
    }
    setPurchaseMessage('');
    setPendingAction('CONTACT');
  };

  const executeContact = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      setPendingAction(null);
      router.push('/login');
      return;
    }

    setPendingAction(null);
    setIsPurchasing(true);
    setPurchaseMessage('Enviando solicitud de trabajo...');

    try {
      const response = await fetch(
        'https://mosstall-desa-production.up.railway.app/api/transactions',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ productId }),
        }
      );
      const data: TransactionResponse = await response.json();

      if (response.ok) {
        setPurchaseMessage('✅ ¡Solicitud enviada con éxito! Redirigiendo a tu panel...');
        setIsRedirecting(true);
        setTimeout(() => router.push('/dashboard'), 1500);
      } else {
        setPurchaseMessage(`Error: ${data.error || 'Error al contratar.'}`);
        setIsPurchasing(false);
      }
    } catch (err) {
      console.error(err);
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

  const productCurrency: CurrencyCode =
    (product as Product & { currency?: CurrencyCode }).currency === 'USD' ? 'USD' : 'ARS';
  const isUsd = productCurrency === 'USD';
  const showPrice = product.price > 0;
  const isService = product.type === 'SERVICIO';
  const priceDisplay = showPrice
    ? formatProductPrice(product.price, productCurrency)
    : isService
      ? 'A Cotizar'
      : 'GRATIS';
  const canBuyDirectly =
    (product.type === 'PRODUCTO' || product.type === 'INFOPRODUCTO') && product.price > 0;
  const hasSpecs =
    product.brand ||
    product.model ||
    product.year ||
    (product.mileage !== null && product.mileage !== undefined);
  const isOwner = currentUserId === product.store?.owner?.id;

  const visibleStoreName = product.store?.name || product.store?.owner?.name || 'Tienda Oficial';
  const storeLogoUrl = (product.store as { logoUrl?: string | null } | undefined)?.logoUrl;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <main className="container mx-auto px-4 py-4 md:py-5 max-w-6xl">
        <div className="text-xs text-slate-500 mb-3 flex items-center gap-2 font-medium">
          <Link href="/" className="hover:text-[#1a237e] transition-colors">
            Inicio
          </Link>
          <span>/</span>
          <span className="text-[#1a237e] font-bold">{product.category?.name || 'Otros'}</span>
          {product.suggestedCategory && (
            <span className="text-slate-400 italic ml-1">({product.suggestedCategory})</span>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <ProductGallery
            images={product.images}
            title={product.title}
            selectedImage={selectedImage}
            onSelectImage={setSelectedImage}
          />

          <div className="lg:col-span-6 space-y-4">
            <div className="bg-white p-5 lg:p-6 rounded-2xl shadow-sm border border-slate-200">
              <div className="flex items-center gap-2.5 mb-2.5 flex-wrap">
                <span
                  className={`px-2.5 py-0.5 rounded-md text-[11px] font-black uppercase tracking-wider ${
                    product.status === 'DISPONIBLE'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {product.status}
                </span>
                <span className="text-slate-300 text-xs">|</span>
                <span className="text-slate-500 text-[11px] font-bold uppercase tracking-wider">
                  {product.type}
                </span>
                {isUsd && showPrice && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-emerald-50 text-emerald-800 border border-emerald-200">
                    Precio en Dólares (USD)
                  </span>
                )}
              </div>

              <h1 className="text-2xl md:text-3xl font-black text-slate-900 mb-2 leading-tight tracking-tight">
                {product.title}
              </h1>

              <div className="flex items-baseline gap-2 mb-4">
                <span className="text-3xl md:text-4xl font-black text-[#1a237e] tracking-tight">
                  {priceDisplay}
                </span>
                {isService && (
                  <span className="text-slate-500 text-sm font-medium">/ estimado</span>
                )}
              </div>

              <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200/80 mb-4 transition-colors hover:border-[#1a237e]/30">
                <StoreAvatar
                  logoUrl={storeLogoUrl}
                  name={visibleStoreName}
                  size="sm"
                  shape="circle"
                />
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">
                    Publicado por
                  </p>
                  <Link
                    href={`/profile/${product.store?.owner?.id}`}
                    className="text-slate-900 font-bold text-base hover:text-[#1a237e] transition-colors block truncate"
                  >
                    {visibleStoreName}
                  </Link>
                </div>
              </div>

              {hasSpecs && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 mb-4">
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
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 text-center">
                  <p className="text-[#1a237e] font-black text-sm">Esta es tu publicación</p>
                  <p className="text-xs text-[#1a237e]/75 font-medium">
                    No puedes comprar tu propio producto.
                  </p>
                </div>
              ) : (
                product.status === 'DISPONIBLE' && (
                  <div className="space-y-2.5">
                    {canBuyDirectly ? (
                      <button
                        onClick={requestPurchase}
                        disabled={isPurchasing || isRedirecting}
                        className="w-full bg-[#1a237e] hover:bg-[#121858] text-white font-black py-3 rounded-xl text-base shadow-md shadow-[#1a237e]/20 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-wait"
                      >
                        {isRedirecting
                          ? 'Redirigiendo...'
                          : isUsd
                            ? 'Acordar pago / Contactar al vendedor'
                            : 'Comprar Ahora'}
                      </button>
                    ) : (
                      <button
                        onClick={requestContact}
                        disabled={isPurchasing || isRedirecting}
                        className="w-full bg-[#1a237e] hover:bg-[#121858] text-white font-black py-3 rounded-xl text-base shadow-md shadow-[#1a237e]/20 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-wait"
                      >
                        {isRedirecting ? 'Enviando...' : 'Contratar Servicio'}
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
            </div>

            <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
              <h3 className="text-base font-black text-slate-900 mb-2">Descripción</h3>
              <p className="text-slate-700 leading-relaxed whitespace-pre-line text-sm">
                {product.description}
              </p>
            </div>
          </div>
        </div>

        <ProductQuestionsSection
          productId={productId}
          questions={product.questions}
          visibleStoreName={visibleStoreName}
          isOwner={isOwner}
          currentUserId={currentUserId}
        />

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
            title: product.title,
            subtitle: `Vendido por ${visibleStoreName}`,
            price: priceDisplay,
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