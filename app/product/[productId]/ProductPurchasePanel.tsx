// app/product/[productId]/ProductPurchasePanel.tsx
"use client";

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import ConfirmActionModal from '../../../components/ConfirmActionModal';
import { CurrencyCode, formatProductPrice } from '../../../lib/currency';
import { API_BASE, authFetch, getAccessToken } from '../../../lib/authSession';
import { Product, TransactionResponse } from './types';

type PendingPurchaseAction = 'PURCHASE' | 'CONTACT' | null;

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

  const [quantity, setQuantity] = useState<number>(1);
  const [purchaseMessage, setPurchaseMessage] = useState('');
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [isLoadingWhatsapp, setIsLoadingWhatsapp] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingPurchaseAction>(null);

  useEffect(() => {
    setQuantity(1);
    setPurchaseMessage('');
    setPendingAction(null);
  }, [productId]);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const maxOrderQuantity =
    product.type === 'PRODUCTO'
      ? Math.max(1, Math.min(Number(product.stock) || 1, MAX_QUANTITY_PER_ORDER))
      : 1;

  const safeQuantity = Math.max(1, Math.min(quantity, maxOrderQuantity));

  const canBuyDirectly =
    !isClassified &&
    (product.type === 'PRODUCTO' || product.type === 'INFOPRODUCTO') &&
    product.price > 0;

  const showQuantitySelector =
    !isOwner &&
    product.status === 'DISPONIBLE' &&
    isPhysicalProduct &&
    canBuyDirectly &&
    maxOrderQuantity > 1;

  const subtotalFormatted = showPrice
    ? formatProductPrice(product.price * safeQuantity, productCurrency)
    : priceDisplay;

  const storeMeta = product.store as
    | (NonNullable<Product['store']> & { hasWhatsappContact?: boolean })
    | null
    | undefined;

  const hasWhatsappAvailable = Boolean(
    storeMeta?.hasWhatsappContact ?? storeMeta?.contactPhone
  );

  // TASK 67.3: Resuelve el enlace de WhatsApp bajo demanda vía endpoint protegido con rate limiting y LeadEvent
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
          price: subtotalFormatted,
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
    </>
  );
}