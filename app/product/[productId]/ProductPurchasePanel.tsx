// app/product/[productId]/ProductPurchasePanel.tsx
"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import ConfirmActionModal from '../../../components/ConfirmActionModal';
import { CurrencyCode, formatProductPrice } from '../../../lib/currency';
import { API_BASE, authFetch, getAccessToken } from '../../../lib/authSession';
import { useCart } from '../../../providers/CartProvider';
import { Product, ProductVariant, TransactionResponse } from './types';

type PendingPurchaseAction = 'PURCHASE' | 'CONTACT' | 'REPLACE_CART' | null;

const MAX_QUANTITY_PER_ORDER = 20;

interface ProductPurchasePanelProps {
  product: Product;
  productId: string;
  isOwner: boolean;
  isClassified: boolean;
  isService: boolean;
  isPhysicalProduct: boolean;
  isUsd: boolean;
  showPrice: boolean;
  priceDisplay: string;
  productCurrency: CurrencyCode;
  visibleStoreName: string;
  selectedImage: string | null;
}

export default function ProductPurchasePanel({
  product,
  productId,
  isOwner,
  isClassified,
  isService,
  isPhysicalProduct,
  isUsd,
  showPrice,
  priceDisplay,
  productCurrency,
  visibleStoreName,
  selectedImage,
}: ProductPurchasePanelProps) {
  const router = useRouter();
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { addItem, replaceCartWithItem, setDrawerOpen } = useCart();

  const activeVariants = useMemo(
    () => (Array.isArray(product.variants) ? product.variants.filter((v) => v.isActive !== false) : []),
    [product.variants]
  );
  const hasVariants = activeVariants.length > 0;

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState<number>(1);
  const [purchaseMessage, setPurchaseMessage] = useState('');
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [isLoadingWhatsapp, setIsLoadingWhatsapp] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingPurchaseAction>(null);
  const [cartConflictStore, setCartConflictStore] = useState<string | null>(null);

  useEffect(() => {
    setQuantity(1);
    setPurchaseMessage('');
    setPendingAction(null);
    setSelectedVariantId(null);
    setCartConflictStore(null);
  }, [productId]);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const selectedVariant: ProductVariant | null = useMemo(() => {
    if (!selectedVariantId) return null;
    return activeVariants.find((v) => v.id === selectedVariantId) || null;
  }, [activeVariants, selectedVariantId]);

  const effectiveUnitPrice =
    selectedVariant && typeof selectedVariant.price === 'number' && selectedVariant.price > 0
      ? selectedVariant.price
      : product.price;

  const effectiveStock = hasVariants
    ? selectedVariant
      ? selectedVariant.stock
      : 0
    : Number(product.stock) || 0;

  const maxOrderQuantity =
    product.type === 'PRODUCTO'
      ? Math.max(1, Math.min(effectiveStock || 1, MAX_QUANTITY_PER_ORDER))
      : 1;

  const safeQuantity = Math.max(1, Math.min(quantity, maxOrderQuantity));

  const canBuyDirectly =
    !isClassified &&
    (product.type === 'PRODUCTO' || product.type === 'INFOPRODUCTO') &&
    effectiveUnitPrice > 0;

  const showQuantitySelector =
    !isOwner &&
    product.status === 'DISPONIBLE' &&
    isPhysicalProduct &&
    canBuyDirectly &&
    (!hasVariants || Boolean(selectedVariant && selectedVariant.stock > 0)) &&
    maxOrderQuantity > 1;

  const subtotalFormatted = showPrice
    ? formatProductPrice(effectiveUnitPrice * safeQuantity, productCurrency)
    : priceDisplay;

  const hasWhatsappAvailable = Boolean(
    product.store?.hasWhatsappContact ?? product.store?.contactPhone
  );

  const ensureVariantSelection = (): boolean => {
    if (!hasVariants) return true;
    if (!selectedVariant) {
      setPurchaseMessage('Error: Seleccioná una opción/variante disponible antes de continuar.');
      return false;
    }
    if (selectedVariant.stock <= 0) {
      setPurchaseMessage('Error: La variante elegida está sin stock.');
      return false;
    }
    return true;
  };

  const handleOpenWhatsAppLead = async () => {
    if (isLoadingWhatsapp) return;
    setIsLoadingWhatsapp(true);
    setPurchaseMessage('');

    try {
      const token = getAccessToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const res = await fetch(
        `${API_BASE}/products/${encodeURIComponent(product.id)}/whatsapp-lead`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ source: 'PRODUCT_PURCHASE_PANEL' }),
        }
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok || typeof data.whatsappUrl !== 'string') {
        setPurchaseMessage(
          `Error: ${data.error || 'No se pudo iniciar el contacto por WhatsApp.'}`
        );
        return;
      }

      if (data.whatsappUrl.startsWith('https://wa.me/')) {
        window.open(data.whatsappUrl, '_blank', 'noopener,noreferrer');
      }
    } catch {
      setPurchaseMessage('Error de conexión al abrir WhatsApp.');
    } finally {
      setIsLoadingWhatsapp(false);
    }
  };

  const buildCartPayload = () => ({
    productId: product.id,
    variantId: selectedVariant ? selectedVariant.id : null,
    variantLabel: selectedVariant ? selectedVariant.label : null,
    title: product.title,
    unitPrice: effectiveUnitPrice,
    quantity: safeQuantity,
    maxStock: effectiveStock > 0 ? effectiveStock : 1,
    image: selectedImage,
    storeId: product.store?.id || product.storeId,
    storeName: visibleStoreName,
    deliveryMode: product.deliveryMode,
  });

  const handleAddToCart = () => {
    if (!ensureVariantSelection()) return;
    setPurchaseMessage('');
    const result = addItem(buildCartPayload());
    if (!result.ok && result.reason === 'DIFFERENT_STORE') {
      setCartConflictStore(result.currentStoreName);
      setPendingAction('REPLACE_CART');
      return;
    }
    setPurchaseMessage('✅ Agregado al carrito de esta tienda.');
    setDrawerOpen(true);
  };

  const confirmReplaceCart = () => {
    replaceCartWithItem(buildCartPayload());
    setPendingAction(null);
    setCartConflictStore(null);
    setPurchaseMessage('✅ Carrito actualizado con la nueva tienda.');
    setDrawerOpen(true);
  };

  const requestPurchase = () => {
    if (isPurchasing || isRedirecting) return;
    if (!ensureVariantSelection()) return;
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
    const query = new URLSearchParams();
    if (safeQuantity > 1) query.set('quantity', String(safeQuantity));
    if (selectedVariant) query.set('variantId', selectedVariant.id);
    const qs = query.toString();
    const targetUrl = qs
      ? `/checkout/${encodeURIComponent(productId)}?${qs}`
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

  if (isOwner) {
    return (
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 text-center mb-5 space-y-2">
        <p className="text-[#1a237e] font-black text-sm">Esta es tu publicación</p>
        <p className="text-xs text-[#1a237e]/75 font-medium">
          No puedes comprar tu propio producto.
        </p>
        <Link
          href={`/product/${encodeURIComponent(product.id)}/edit`}
          className="inline-block px-4 py-1.5 rounded-lg bg-[#1a237e] text-white text-xs font-black hover:bg-[#121858]"
        >
          ✏️ Editar publicación
        </Link>
      </div>
    );
  }

  if (product.status !== 'DISPONIBLE') {
    return null;
  }

  return (
    <>
      {/* Selector obligatorio de Variantes con Stock Propio (Task 68.1) */}
      {hasVariants && (
        <div className="mb-5 p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-black text-slate-900 uppercase tracking-wider">
              Elegí una opción *
            </p>
            {selectedVariant && (
              <span className="text-[11px] font-bold text-[#1a237e]">
                {selectedVariant.stock <= 3
                  ? `¡Últimas ${selectedVariant.stock} unid.!`
                  : `${selectedVariant.stock} disponibles`}
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {activeVariants.map((variant) => {
              const outOfStock = variant.stock <= 0;
              const isSelected = selectedVariantId === variant.id;
              return (
                <button
                  key={variant.id}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => {
                    setSelectedVariantId(variant.id);
                    setQuantity(1);
                    setPurchaseMessage('');
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black border transition-all text-left ${
                    outOfStock
                      ? 'bg-slate-100 text-slate-400 border-slate-200 line-through cursor-not-allowed'
                      : isSelected
                        ? 'bg-[#1a237e] text-white border-[#1a237e] shadow-xs'
                        : 'bg-white text-slate-800 border-slate-200 hover:border-[#1a237e]/50'
                  }`}
                >
                  <span>{variant.label}</span>
                  {outOfStock ? (
                    <span className="ml-1.5 text-[10px] font-bold text-slate-400">Sin stock</span>
                  ) : variant.stock <= 3 ? (
                    <span
                      className={`ml-1.5 text-[10px] font-bold ${
                        isSelected ? 'text-amber-300' : 'text-amber-700'
                      }`}
                    >
                      (Últimas)
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {selectedVariant && typeof selectedVariant.price === 'number' && selectedVariant.price > 0 && (
            <p className="text-xs font-bold text-slate-600 pt-1">
              Precio de esta opción:{' '}
              <span className="text-[#1a237e] font-black">
                {formatProductPrice(selectedVariant.price, productCurrency)}
              </span>
            </p>
          )}
        </div>
      )}

      {showQuantitySelector && (
        <div className="mb-5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-black text-slate-900">Cantidad</p>
            <p className="text-[11px] text-slate-500 font-medium">
              Hasta {maxOrderQuantity} {maxOrderQuantity === 1 ? 'unidad' : 'unidades'} por compra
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
              <span className="font-black text-[#1a237e]">{subtotalFormatted}</span>
            </div>
          )}
        </div>
      )}

      <div className="space-y-2.5 mb-5">
        {isClassified ? (
          <>
            {hasWhatsappAvailable ? (
              <button
                type="button"
                onClick={() => void handleOpenWhatsAppLead()}
                disabled={isLoadingWhatsapp}
                className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-black py-3.5 px-4 rounded-xl text-base shadow-md shadow-emerald-600/20 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <span>💬</span>
                <span>{isLoadingWhatsapp ? 'Conectando...' : 'Contactar por WhatsApp'}</span>
              </button>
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
          <>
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

            {!isUsd && (
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={isPurchasing || isRedirecting}
                className="w-full bg-indigo-50 hover:bg-indigo-100 text-[#1a237e] border border-indigo-200 font-black py-3 rounded-xl text-sm transition-colors flex items-center justify-center gap-2"
              >
                <span>🛒</span>
                <span>Agregar al carrito de {visibleStoreName}</span>
              </button>
            )}
          </>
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
          title: `${safeQuantity > 1 ? `${safeQuantity}x ` : ''}${product.title}${selectedVariant ? ` (${selectedVariant.label})` : ''}`,
          subtitle: `Vendido por ${visibleStoreName}`,
          price: subtotalFormatted,
          image: selectedImage,
        }}
        isLoading={isRedirecting}
        onConfirm={executePurchase}
        onCancel={() => setPendingAction(null)}
      />

      <ConfirmActionModal
        isOpen={pendingAction === 'REPLACE_CART'}
        title="Tu carrito pertenece a otra tienda"
        description={`Ya tenés productos de "${cartConflictStore || 'otra tienda'}" en tu carrito. Para cobrar 1 solo envío de Neo Mandados y 1 solo pago Split, cada pedido debe ser de una única tienda. ¿Querés reemplazar el carrito actual por este artículo?`}
        confirmLabel="Reemplazar carrito"
        cancelLabel="Mantener actual"
        summary={{
          title: `${product.title}${selectedVariant ? ` (${selectedVariant.label})` : ''}`,
          subtitle: `Nueva tienda: ${visibleStoreName}`,
          price: subtotalFormatted,
          image: selectedImage,
        }}
        isLoading={false}
        onConfirm={confirmReplaceCart}
        onCancel={() => {
          setPendingAction(null);
          setCartConflictStore(null);
        }}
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
    </>
  );
}