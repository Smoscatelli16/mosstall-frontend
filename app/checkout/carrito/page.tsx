// app/checkout/carrito/page.tsx
"use client";

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCart } from '../../../providers/CartProvider';
import {
  API_BASE,
  authFetch,
  fetchCurrentUserProfile,
  getAccessToken,
} from '../../../lib/authSession';
import { formatProductPrice } from '../../../lib/currency';
import DeliveryAddressSection from '../[productId]/DeliveryAddressSection';
import TransferQrView from '../[productId]/TransferQrView';
import MercadoPagoBrickView from '../[productId]/MercadoPagoBrickView';
import { BrickSuccessView } from '../[productId]/CheckoutSpecialViews';
import {
  BindTransferData,
  CheckoutBreakdown,
  Coordinates,
  DeliveryType,
  PaymentGateway,
  calculateLocalBreakdown,
} from '../[productId]/types';

export default function CartCheckoutPage() {
  const router = useRouter();
  const { items, storeId, storeName, subtotal, totalUnits, clearCart } = useCart();

  const [deliveryType, setDeliveryType] = useState<DeliveryType>('PICKUP');
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [shippingAddress, setShippingAddress] = useState('');
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);
  const [shippingCost, setShippingCost] = useState(0);
  const [shippingDistanceKm, setShippingDistanceKm] = useState<number | null>(null);

  const [gateway, setGateway] = useState<PaymentGateway>('MERCADO_PAGO');
  const [isMpSplitEnabled, setIsMpSplitEnabled] = useState(true);
  const [serverBreakdown, setServerBreakdown] = useState<CheckoutBreakdown | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bindResponse, setBindResponse] = useState<BindTransferData | null>(null);
  const [brickSuccessState, setBrickSuccessState] = useState<{
    status: 'approved' | 'pending';
    transactionId?: string;
  } | null>(null);

  useEffect(() => {
    if (items.length === 0 || !getAccessToken()) return;

    const controller = new AbortController();
    const activeShipping = deliveryType === 'SHIPPING' ? shippingCost : 0;

    const syncQuote = async () => {
      try {
        const res = await authFetch(
          `${API_BASE}/payments/mp/quote`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              items: items.map((i) => ({
                productId: i.productId,
                variantId: i.variantId,
                quantity: i.quantity,
              })),
              deliveryType: deliveryType === 'SHIPPING' ? 'DELIVERY' : 'PICKUP',
              addressId: deliveryType === 'SHIPPING' ? selectedAddressId || undefined : undefined,
              shippingCost: activeShipping,
              applyGatewaySurcharge: gateway === 'MERCADO_PAGO',
            }),
          },
          { redirectOnAuthFailure: false }
        );
        const data = await res.json().catch(() => ({}));
        if (controller.signal.aborted) return;

        if (!res.ok) {
          setError(data.error || 'No pudimos cotizar el carrito.');
          return;
        }
        setError(null);
        if (typeof data.isMpSplitEnabled === 'boolean') {
          setIsMpSplitEnabled(data.isMpSplitEnabled);
          if (!data.isMpSplitEnabled) setGateway('BIND');
        }
        if (data.breakdown) {
          setServerBreakdown(data.breakdown);
        }
      } catch {
        // Fallback local si hay corte puntual
      }
    };

    void syncQuote();
    return () => controller.abort();
  }, [items, deliveryType, selectedAddressId, shippingCost, gateway]);

  const handleQuoteReady = useCallback(
    (payload: {
      addressId: string;
      addressLabel: string;
      coordinates: Coordinates;
      shippingCost: number;
      distanceKm: number | null;
    }) => {
      setServerBreakdown(null);
      setSelectedAddressId(payload.addressId);
      setShippingAddress(payload.addressLabel);
      setCoordinates(payload.coordinates);
      setShippingCost(payload.shippingCost);
      setShippingDistanceKm(payload.distanceKm);
    },
    []
  );

  const handleQuoteReset = useCallback(() => {
    setServerBreakdown(null);
    setSelectedAddressId(null);
    setShippingAddress('');
    setCoordinates(null);
    setShippingCost(0);
    setShippingDistanceKm(null);
  }, []);

  const activeShippingCost = deliveryType === 'SHIPPING' ? shippingCost : 0;
  const breakdown: CheckoutBreakdown =
    serverBreakdown ||
    calculateLocalBreakdown(subtotal, activeShippingCost, gateway === 'MERCADO_PAGO');

  const showInlineBrick =
    gateway === 'MERCADO_PAGO' &&
    isMpSplitEnabled &&
    (deliveryType === 'PICKUP' || (Boolean(selectedAddressId) && shippingCost > 0));

  const handleBrickSuccess = useCallback(
    (payload: { status: 'approved' | 'pending'; transactionId?: string }) => {
      clearCart();
      setError(null);
      setBrickSuccessState(payload);
    },
    [clearCart]
  );

  const handleBrickError = useCallback((message: string) => {
    setError(message);
  }, []);

  const handleConfirmCartOrder = async () => {
    if (!getAccessToken()) {
      router.push('/login?redirect=/checkout/carrito');
      return;
    }

    const me = await fetchCurrentUserProfile(true);
    if (me && me.isProfileComplete === false) {
      router.push('/onboarding/profile?next=/checkout/carrito');
      return;
    }

    if (deliveryType === 'SHIPPING' && (!selectedAddressId || shippingCost === 0)) {
      setError('Seleccioná un domicilio de entrega antes de continuar.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      const res = await authFetch(`${API_BASE}/transactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity,
          })),
          paymentGateway: gateway,
          deliveryType,
          addressId: deliveryType === 'SHIPPING' ? selectedAddressId : undefined,
          shippingAddress: deliveryType === 'SHIPPING' ? shippingAddress : undefined,
          shippingCoordinates: deliveryType === 'SHIPPING' ? coordinates : undefined,
          shippingCost: activeShippingCost,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo iniciar la orden del carrito.');
      }

      clearCart();

      if (gateway === 'MERCADO_PAGO' && data.paymentUrl) {
        window.location.href = data.paymentUrl;
      } else if (gateway === 'BIND' && data.bindData) {
        setBindResponse({
          ...data.bindData,
          amountToPay: breakdown.buyerTotal,
          transactionId:
            data.id || data.transaction?.id || data.transactionId || data.bindData.transactionId,
        });
      } else {
        router.push('/dashboard');
      }
    } catch (err: any) {
      setError(err?.message || 'Error al confirmar el pedido.');
      setIsProcessing(false);
    }
  };

  if (brickSuccessState) {
    return (
      <BrickSuccessView
        status={brickSuccessState.status}
        onContinue={() =>
          router.push(
            brickSuccessState.transactionId
              ? `/chat/${encodeURIComponent(brickSuccessState.transactionId)}`
              : '/dashboard'
          )
        }
      />
    );
  }

  if (bindResponse) {
    return (
      <main className="min-h-[calc(100vh-56px)] bg-slate-50 py-6 px-4">
        <div className="container mx-auto max-w-4xl">
          <TransferQrView
            checkoutData={{
              type: 'PRODUCT',
              id: bindResponse.transactionId || 'carrito',
              title: `Pedido ${storeName || 'Tienda'} (${totalUnits} unid.)`,
              price: breakdown.productPrice,
              currency: 'ARS',
              sellerName: storeName || 'Tienda Oficial',
            }}
            bindResponse={bindResponse}
            fallbackTotal={breakdown.buyerTotal}
            onChangePaymentMethod={() => {
              setBindResponse(null);
              setIsProcessing(false);
            }}
            onGoToDashboard={() => router.push('/dashboard')}
          />
        </div>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="min-h-[calc(100vh-56px)] bg-slate-50 flex flex-col items-center justify-center p-6 text-center gap-3">
        <span className="text-4xl">🛒</span>
        <h1 className="text-xl font-black text-slate-900">Tu carrito está vacío</h1>
        <p className="text-sm text-slate-500 max-w-sm">
          Agregá artículos de una tienda para pagar en un solo pedido y ahorrar en el envío.
        </p>
        <Link
          href="/"
          className="px-5 py-2.5 rounded-xl bg-[#1a237e] text-white font-black text-sm"
        >
          Explorar catálogo
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-[calc(100vh-56px)] bg-slate-50 text-slate-900 py-5 px-4 font-sans">
      <div className="container mx-auto max-w-5xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h1 className="text-xl md:text-2xl font-black text-slate-900">
              Checkout Único · {storeName}
            </h1>
            <p className="text-xs text-slate-500 font-semibold">
              {items.length} artículos ({totalUnits} unidades) · 1 solo pago protegido y 1 solo envío
            </p>
          </div>
          <Link href="/" className="text-xs font-bold text-[#1a237e] hover:underline">
            ← Seguir agregando de {storeName}
          </Link>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-[#d50000] text-xs font-bold text-center">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-4">
            <DeliveryAddressSection
              storeId={storeId || undefined}
              deliveryType={deliveryType}
              onDeliveryTypeChange={setDeliveryType}
              selectedAddressId={selectedAddressId}
              shippingCost={shippingCost}
              shippingDistanceKm={shippingDistanceKm}
              onQuoteReady={handleQuoteReady}
              onQuoteReset={handleQuoteReset}
            />

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
              <h2 className="text-base font-black text-slate-900 border-b border-slate-100 pb-2">
                Medio de Pago
              </h2>
              <button
                type="button"
                disabled={!isMpSplitEnabled}
                onClick={() => setGateway('MERCADO_PAGO')}
                className={`w-full text-left p-3.5 rounded-xl border-2 transition-all ${
                  !isMpSplitEnabled
                    ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
                    : gateway === 'MERCADO_PAGO'
                      ? 'border-[#1a237e] bg-[#1a237e]/5'
                      : 'border-slate-200 bg-white'
                }`}
              >
                <p className="font-bold text-sm text-slate-900">💳 Mercado Pago (Tarjeta / Saldo)</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pago Split unificado sin salir de Mission Vende.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setGateway('BIND')}
                className={`w-full text-left p-3.5 rounded-xl border-2 transition-all ${
                  gateway === 'BIND'
                    ? 'border-[#1a237e] bg-[#1a237e]/5'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <p className="font-bold text-sm text-slate-900">🏦 Transferencia Bancaria (QR / CVU)</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Sin recargos financieros de tarjeta.
                </p>
              </button>
            </div>

            {showInlineBrick && (
              <MercadoPagoBrickView
                items={items.map((i) => ({
                  productId: i.productId,
                  variantId: i.variantId,
                  quantity: i.quantity,
                }))}
                amount={breakdown.buyerTotal}
                deliveryType={deliveryType}
                addressId={selectedAddressId || undefined}
                onPaymentSuccess={handleBrickSuccess}
                onPaymentError={handleBrickError}
              />
            )}
          </div>

          <aside className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h2 className="text-base font-black text-slate-900 border-b border-slate-100 pb-2">
              Resumen del Pedido
            </h2>

            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              {items.map((item) => (
                <div
                  key={`${item.productId}::${item.variantId || ''}`}
                  className="flex items-start justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">
                      {item.quantity}x {item.title}
                    </p>
                    {item.variantLabel && (
                      <p className="text-[11px] text-slate-500">{item.variantLabel}</p>
                    )}
                  </div>
                  <span className="font-black text-slate-900 shrink-0">
                    {formatProductPrice(item.unitPrice * item.quantity, 'ARS')}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600 font-semibold">
                <span>Subtotal productos</span>
                <span>{formatProductPrice(breakdown.productPrice, 'ARS')}</span>
              </div>
              <div className="flex justify-between text-slate-600 font-semibold">
                <span>Envío consolidado</span>
                <span>
                  {breakdown.shippingCost > 0
                    ? formatProductPrice(breakdown.shippingCost, 'ARS')
                    : 'Retiro gratis'}
                </span>
              </div>
              {breakdown.buyerServiceTax > 0 && (
                <div className="flex justify-between text-slate-600 font-semibold">
                  <span>Servicio de Fideicomiso</span>
                  <span>{formatProductPrice(breakdown.buyerServiceTax, 'ARS')}</span>
                </div>
              )}
              {breakdown.gatewayFinancialFee > 0 && (
                <div className="flex justify-between text-slate-600 font-semibold">
                  <span>Cargo financiero medio de pago</span>
                  <span>{formatProductPrice(breakdown.gatewayFinancialFee, 'ARS')}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-black text-[#1a237e] pt-2 border-t border-slate-100">
                <span>Total a pagar</span>
                <span>{formatProductPrice(breakdown.buyerTotal, 'ARS')}</span>
              </div>
            </div>

            {!showInlineBrick && (
              <button
                type="button"
                onClick={() => void handleConfirmCartOrder()}
                disabled={isProcessing}
                className="w-full py-3.5 rounded-xl bg-[#1a237e] hover:bg-[#121858] disabled:opacity-50 text-white font-black text-sm shadow-md"
              >
                {isProcessing ? 'Procesando pedido...' : 'Confirmar y Pagar Pedido'}
              </button>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}