// app/checkout/[productId]/page.tsx
"use client";

import { Suspense, useState, useEffect, useCallback } from 'react';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import {
  BindTransferData,
  CheckoutBreakdown,
  CheckoutData,
  Coordinates,
  DeliveryType,
  PaymentGateway,
  calculateLocalBreakdown,
  clampOrderQuantity,
  round2,
} from './types';
import { useCheckoutTelemetry } from './useCheckoutTelemetry';
import TransferQrView from './TransferQrView';
import OrderSummaryCard from './OrderSummaryCard';
import MercadoPagoBrickView from './MercadoPagoBrickView';
import DeliveryAddressSection from './DeliveryAddressSection';
import {
  BrickSuccessView,
  ClassifiedCheckoutView,
  ClassifiedRedirectInfo,
  UsdCheckoutView,
} from './CheckoutSpecialViews';
import {
  API_BASE,
  authFetch,
  fetchCurrentUserProfile,
  getAccessToken,
} from '../../../lib/authSession';
import { formatProductPrice, normalizeCurrencyCode } from '../../../lib/currency';
import {
  DeliveryMode,
  buildWhatsAppDirectUrl,
  isClassifiedListing,
} from '../../../lib/categoryTree';

function CheckoutPageContent() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const genericId = params?.productId as string;
  const rawQueryQty = searchParams.get('quantity');
  const rawVariantId = searchParams.get('variantId') || null;

  const [checkoutData, setCheckoutData] = useState<CheckoutData | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(rawVariantId);
  const [classifiedInfo, setClassifiedInfo] = useState<ClassifiedRedirectInfo | null>(null);
  const [productDeliveryMode, setProductDeliveryMode] = useState<DeliveryMode>('BOTH');
  const [quantity, setQuantity] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isMpSplitEnabled, setIsMpSplitEnabled] = useState<boolean>(false);
  const [serverBreakdown, setServerBreakdown] = useState<CheckoutBreakdown | null>(null);

  const [gateway, setGateway] = useState<PaymentGateway>('MERCADO_PAGO');
  const [isProcessing, setIsProcessing] = useState(false);
  const [bindResponse, setBindResponse] = useState<BindTransferData | null>(null);
  const [brickSuccessState, setBrickSuccessState] = useState<{
    status: 'approved' | 'pending';
    transactionId?: string;
  } | null>(null);

  const [deliveryType, setDeliveryType] = useState<DeliveryType>('PICKUP');
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [shippingAddress, setShippingAddress] = useState('');
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);
  const [shippingCost, setShippingCost] = useState(0);
  const [shippingDistanceKm, setShippingDistanceKm] = useState<number | null>(null);

  const {
    trackShippingCalculated,
    trackPaymentMethodSelected,
    trackCheckoutCompleted,
    resetCheckoutCompletion,
  } = useCheckoutTelemetry({
    checkoutData,
    deliveryType,
    shippingCost,
    shippingDistanceKm,
  });

  useEffect(() => {
    if (!genericId) return;

    const controller = new AbortController();

    const fetchCheckoutData = async () => {
      const token = getAccessToken();

      if (token) {
        const me = await fetchCurrentUserProfile(false);
        if (me && me.isProfileComplete === false) {
          const qs = new URLSearchParams();
          if (rawQueryQty) qs.set('quantity', rawQueryQty);
          if (rawVariantId) qs.set('variantId', rawVariantId);
          const nextPath = qs.toString()
            ? `/checkout/${genericId}?${qs.toString()}`
            : `/checkout/${genericId}`;
          router.replace(`/onboarding/profile?next=${encodeURIComponent(nextPath)}`);
          return;
        }
      }

      try {
        let currentData: CheckoutData | null = null;
        const prodRes = await fetch(`${API_BASE}/products/${encodeURIComponent(genericId)}`, {
          signal: controller.signal,
        });

        if (prodRes.ok) {
          const product = await prodRes.json();
          const currency = normalizeCurrencyCode(product.currency);
          const breadcrumbTokens = Array.isArray(product.categoryBreadcrumb)
            ? product.categoryBreadcrumb.map((b: any) => b.slug || b.name)
            : [];
          const hasVehicleSpecs = Boolean(
            product.brand ||
              product.model ||
              product.year ||
              (product.mileage !== null && product.mileage !== undefined)
          );

          const classified = isClassifiedListing({
            type: product.type,
            price: product.price,
            categorySlugOrName: product.category?.slug || product.category?.name,
            breadcrumbSlugsOrNames: breadcrumbTokens,
            hasVehicleSpecs,
          });

          if (classified) {
            const formattedPrice =
              product.price > 0 ? formatProductPrice(product.price, currency) : 'A Cotizar';
            setClassifiedInfo({
              id: product.id,
              title: product.title,
              formattedPrice,
              sellerName: product.store?.name || product.creator?.name || 'Vendedor',
              image: product.images?.[0],
              whatsAppUrl: buildWhatsAppDirectUrl({
                rawPhone: product.store?.contactPhone,
                productTitle: product.title,
                formattedPrice,
                productUrl: `https://mosstall-frontend.vercel.app/product/${encodeURIComponent(product.id)}`,
              }),
            });
            setLoading(false);
            return;
          }

          const activeVariants = Array.isArray(product.variants)
            ? product.variants.filter((v: any) => v.isActive !== false)
            : [];
          const matchedVariant = rawVariantId
            ? activeVariants.find((v: any) => v.id === rawVariantId) || null
            : null;

          if (activeVariants.length > 0 && !matchedVariant) {
            throw new Error('Seleccioná una variante disponible desde la página del producto.');
          }

          setSelectedVariantId(matchedVariant ? matchedVariant.id : null);

          const mode: DeliveryMode =
            product.deliveryMode === 'DELIVERY_ONLY' || product.deliveryMode === 'PICKUP_ONLY'
              ? product.deliveryMode
              : 'BOTH';
          setProductDeliveryMode(mode);
          setDeliveryType(mode === 'DELIVERY_ONLY' ? 'SHIPPING' : 'PICKUP');

          const isPhysical = product.type === 'PRODUCTO';
          const effectiveStock = matchedVariant ? Number(matchedVariant.stock) : Number(product.stock);
          const effectivePrice =
            matchedVariant && typeof matchedVariant.price === 'number' && matchedVariant.price > 0
              ? matchedVariant.price
              : product.price;

          const maxQty = isPhysical ? clampOrderQuantity(effectiveStock, effectiveStock) : 1;
          const initialQty = isPhysical ? clampOrderQuantity(rawQueryQty, maxQty) : 1;
          setQuantity(initialQty);

          const mpConnected = currency === 'ARS' && Boolean(product.store?.isMpConnected);
          currentData = {
            type: 'PRODUCT',
            id: product.id,
            title: matchedVariant ? `${product.title} (${matchedVariant.label})` : product.title,
            price: effectivePrice,
            currency,
            image: product.images?.[0],
            sellerName: product.store?.name || product.creator?.name || 'Tienda Oficial',
            storeId: product.storeId,
            isMpConnected: mpConnected,
            maxQuantity: maxQty,
          };
          setCheckoutData(currentData);
          setIsMpSplitEnabled(mpConnected);
          if (!mpConnected) {
            setGateway('BIND');
          }
        } else if (token) {
          const txRes = await authFetch(`${API_BASE}/transactions/${encodeURIComponent(genericId)}`);
          if (txRes.ok) {
            const tx = await txRes.json();
            if (tx.state !== 'PENDING') {
              throw new Error('Esta transacción ya no está pendiente de pago.');
            }

            setQuantity(1);
            currentData = {
              type: 'TRANSACTION',
              id: tx.id,
              title: tx.product?.title || 'Acuerdo de Mercado Inverso',
              price: Number(tx.targetNetAmount || tx.amount),
              currency: normalizeCurrencyCode(tx.product?.currency),
              sellerName: 'Acuerdo Privado',
              storeId: tx.storeId || tx.product?.storeId,
              isMpConnected: false,
              maxQuantity: 1,
            };
            setCheckoutData(currentData);
            setIsMpSplitEnabled(false);
            setGateway('BIND');
          }
        }

        if (!currentData) {
          throw new Error('No se pudo cargar la información de pago. Verifica el enlace.');
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          setError(err.message);
        }
      } finally {
        setLoading(false);
      }
    };

    void fetchCheckoutData();
    return () => controller.abort();
  }, [genericId, rawQueryQty, rawVariantId, router]);

  const handleDeliveryTypeChange = (nextType: DeliveryType) => {
    if (productDeliveryMode === 'DELIVERY_ONLY' && nextType !== 'SHIPPING') return;
    if (productDeliveryMode === 'PICKUP_ONLY' && nextType !== 'PICKUP') return;
    setServerBreakdown(null);
    setDeliveryType(nextType);
  };

  const maxQuantity = checkoutData?.maxQuantity || 1;
  const safeQuantity = clampOrderQuantity(quantity, maxQuantity);

  const handleQuantityChange = (nextQty: number) => {
    const clamped = clampOrderQuantity(nextQty, maxQuantity);
    setError(null);
    setServerBreakdown(null);
    setQuantity(clamped);
  };

  const isUsdCheckout = checkoutData?.currency === 'USD';

  useEffect(() => {
    if (!checkoutData || checkoutData.type !== 'PRODUCT' || isUsdCheckout) return;
    if (!getAccessToken()) return;

    const controller = new AbortController();
    const currentShipping = deliveryType === 'SHIPPING' ? shippingCost : 0;

    const syncQuote = async () => {
      try {
        const res = await authFetch(
          `${API_BASE}/payments/mp/quote`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              productId: checkoutData.id,
              variantId: selectedVariantId || undefined,
              quantity: safeQuantity,
              shippingCost: currentShipping,
              applyGatewaySurcharge: gateway === 'MERCADO_PAGO',
            }),
          },
          { redirectOnAuthFailure: false }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (controller.signal.aborted) return;

        if (typeof data.isMpSplitEnabled === 'boolean') {
          setIsMpSplitEnabled(data.isMpSplitEnabled);
          if (!data.isMpSplitEnabled) {
            setGateway('BIND');
          }
        }
        if (data.breakdown) {
          setServerBreakdown(data.breakdown);
        }
      } catch {
        // Fallback silencioso a cálculo local exacto
      }
    };

    void syncQuote();
    return () => controller.abort();
  }, [checkoutData, selectedVariantId, safeQuantity, deliveryType, shippingCost, gateway, isUsdCheckout]);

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
      trackShippingCalculated(
        payload.distanceKm ?? undefined,
        payload.shippingCost,
        payload.coordinates.latitude,
        payload.coordinates.longitude
      );
    },
    [trackShippingCalculated]
  );

  const handleQuoteReset = useCallback(() => {
    setServerBreakdown(null);
    setSelectedAddressId(null);
    setShippingAddress('');
    setCoordinates(null);
    setShippingCost(0);
    setShippingDistanceKm(null);
  }, []);

  const handleGatewayChange = (newGateway: PaymentGateway) => {
    if (newGateway === 'MERCADO_PAGO' && (!isMpSplitEnabled || isUsdCheckout)) return;
    setError(null);
    setServerBreakdown(null);
    setGateway(newGateway);
    trackPaymentMethodSelected(newGateway);
  };

  const handleChangePaymentMethod = () => {
    setBindResponse(null);
    setIsProcessing(false);
    setError(null);
    resetCheckoutCompletion();
  };

  const activeShippingCost = deliveryType === 'SHIPPING' ? shippingCost : 0;
  const localSubtotal = round2((checkoutData?.price || 0) * safeQuantity);
  const breakdown: CheckoutBreakdown =
    serverBreakdown ||
    calculateLocalBreakdown(
      localSubtotal,
      activeShippingCost,
      gateway === 'MERCADO_PAGO' && !isUsdCheckout
    );

  const showInlineBrick =
    !isUsdCheckout &&
    checkoutData?.type === 'PRODUCT' &&
    gateway === 'MERCADO_PAGO' &&
    isMpSplitEnabled &&
    (deliveryType === 'PICKUP' || (Boolean(selectedAddressId) && shippingCost > 0));

  const handleBrickSuccess = useCallback(
    (payload: { status: 'approved' | 'pending'; transactionId?: string }) => {
      trackCheckoutCompleted(checkoutData?.id, breakdown.buyerTotal, 'MERCADO_PAGO', deliveryType);
      setError(null);
      setBrickSuccessState(payload);
    },
    [checkoutData?.id, breakdown.buyerTotal, deliveryType, trackCheckoutCompleted]
  );

  const handleBrickError = useCallback((message: string) => {
    setError(message);
  }, []);

  const handleStartUsdAgreement = async () => {
    if (!getAccessToken()) {
      router.push('/login');
      return;
    }

    const me = await fetchCurrentUserProfile(true);
    if (me && me.isProfileComplete === false) {
      router.push(`/onboarding/profile?next=${encodeURIComponent(`/checkout/${genericId}`)}`);
      return;
    }

    setIsProcessing(true);
    setError(null);
    try {
      const res = await authFetch(`${API_BASE}/transactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(checkoutData?.type === 'PRODUCT'
            ? {
                productId: checkoutData.id,
                variantId: selectedVariantId || undefined,
                quantity: safeQuantity,
              }
            : { transactionId: checkoutData?.id }),
          paymentGateway: 'BIND',
          deliveryType: 'PICKUP',
          shippingCost: 0,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo iniciar el acuerdo con el vendedor.');
      }

      const txId = data.id || data.transaction?.id || data.transactionId;
      router.push(txId ? `/chat/${encodeURIComponent(txId)}` : '/dashboard');
    } catch (err: any) {
      setError(err?.message || 'Error al iniciar el acuerdo con el vendedor.');
      setIsProcessing(false);
    }
  };

  const handleConfirmOrder = async () => {
    if (!getAccessToken()) return router.push('/login');

    const me = await fetchCurrentUserProfile(true);
    if (me && me.isProfileComplete === false) {
      router.push(`/onboarding/profile?next=${encodeURIComponent(`/checkout/${genericId}`)}`);
      return;
    }

    if (deliveryType === 'SHIPPING' && (!selectedAddressId || shippingCost === 0)) {
      setError('Seleccioná o guardá un domicilio de entrega antes de continuar.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    const requestBody = {
      ...(checkoutData?.type === 'PRODUCT'
        ? {
            productId: checkoutData.id,
            variantId: selectedVariantId || undefined,
            quantity: safeQuantity,
          }
        : { transactionId: checkoutData?.id }),
      paymentGateway: gateway,
      deliveryType,
      addressId: deliveryType === 'SHIPPING' ? selectedAddressId : undefined,
      shippingAddress: deliveryType === 'SHIPPING' ? shippingAddress : undefined,
      shippingCoordinates: deliveryType === 'SHIPPING' ? coordinates : undefined,
      shippingCost: activeShippingCost,
    };

    try {
      const res = await authFetch(`${API_BASE}/transactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al iniciar el pago.');

      trackCheckoutCompleted(checkoutData?.id, breakdown.buyerTotal, gateway, deliveryType);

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
        throw new Error('Respuesta inválida del servidor.');
      }
    } catch (err: any) {
      setError(err.message);
      setIsProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-56px)] bg-slate-50 flex items-center justify-center">
        <p className="text-[#1a237e] font-bold animate-pulse">Cargando Checkout Seguro...</p>
      </div>
    );
  }

  if (classifiedInfo) {
    return <ClassifiedCheckoutView info={classifiedInfo} />;
  }

  if (error && !checkoutData) {
    return (
      <div className="min-h-[calc(100vh-56px)] bg-slate-50 flex items-center justify-center px-4">
        <p className="text-[#d50000] font-bold text-center">{error}</p>
      </div>
    );
  }

  if (!checkoutData) return null;

  if (isUsdCheckout) {
    return (
      <UsdCheckoutView
        checkoutData={checkoutData}
        safeQuantity={safeQuantity}
        localSubtotal={localSubtotal}
        error={error}
        isProcessing={isProcessing}
        onStartUsdAgreement={() => void handleStartUsdAgreement()}
      />
    );
  }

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

  return (
    <main className="min-h-[calc(100vh-56px)] bg-slate-50 text-slate-900 py-4 px-4 font-sans">
      <div className="container mx-auto max-w-5xl">
        {!bindResponse && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-4">
            <h1 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight">
              Pago Seguro
            </h1>
            <p className="text-slate-600 text-xs font-semibold flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-full border border-slate-200 w-fit">
              <span>🔒</span> Protegido por el Fideicomiso Mission Vende
            </p>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-[#d50000] text-xs font-bold text-center animate-in fade-in">
            {error}
          </div>
        )}

        {bindResponse ? (
          <TransferQrView
            checkoutData={checkoutData}
            bindResponse={bindResponse}
            fallbackTotal={breakdown.buyerTotal}
            onChangePaymentMethod={handleChangePaymentMethod}
            onGoToDashboard={() => router.push('/dashboard')}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
            <div className="lg:col-span-7 space-y-4">
              {productDeliveryMode === 'PICKUP_ONLY' ? (
                <div className="bg-white p-4 md:p-5 rounded-2xl border border-slate-200 shadow-sm space-y-2">
                  <h2 className="text-base font-black text-slate-900">Modalidad de Entrega</h2>
                  <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 text-xs text-slate-800 font-semibold flex items-start gap-2.5">
                    <span className="text-base leading-none mt-0.5">🏪</span>
                    <div>
                      <p className="font-black text-[#1a237e]">
                        Solo retiro en local / punto de entrega
                      </p>
                      <p className="text-slate-600 font-medium mt-0.5">
                        El vendedor configuró este artículo únicamente para retiro sin costo de
                        envío.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {productDeliveryMode === 'DELIVERY_ONLY' && (
                    <div className="px-4 py-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs font-bold text-[#1a237e]">
                      🚚 Este producto ofrece únicamente envío a domicilio con Neo Mandados.
                    </div>
                  )}
                  <DeliveryAddressSection
                    storeId={checkoutData.storeId}
                    deliveryType={deliveryType}
                    onDeliveryTypeChange={handleDeliveryTypeChange}
                    selectedAddressId={selectedAddressId}
                    shippingCost={shippingCost}
                    shippingDistanceKm={shippingDistanceKm}
                    onQuoteReady={handleQuoteReady}
                    onQuoteReset={handleQuoteReset}
                  />
                </div>
              )}

              <div className="bg-white p-4 md:p-5 rounded-2xl border border-slate-200 shadow-sm">
                <h2 className="text-base font-black text-slate-900 border-b border-slate-100 pb-2.5 mb-3.5">
                  Medio de Pago
                </h2>

                <div className="space-y-2.5">
                  <div
                    onClick={() => handleGatewayChange('MERCADO_PAGO')}
                    className={`p-3.5 rounded-xl border-2 transition-all ${
                      !isMpSplitEnabled
                        ? 'border-slate-200 bg-slate-50 opacity-70 cursor-not-allowed'
                        : gateway === 'MERCADO_PAGO'
                          ? 'border-[#1a237e] bg-[#1a237e]/5 cursor-pointer'
                          : 'border-slate-200 bg-white hover:border-slate-300 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-0.5">
                      <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        💳 Tarjeta / Dinero en Mercado Pago
                      </h3>
                      <div
                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                          gateway === 'MERCADO_PAGO' && isMpSplitEnabled
                            ? 'border-[#1a237e]'
                            : 'border-slate-300'
                        }`}
                      >
                        {gateway === 'MERCADO_PAGO' && isMpSplitEnabled && (
                          <div className="w-2 h-2 bg-[#1a237e] rounded-full" />
                        )}
                      </div>
                    </div>
                    {isMpSplitEnabled ? (
                      <p className="text-xs text-slate-600">
                        Pagá sin salir de Mission Vende con acreditación inmediata.
                      </p>
                    ) : (
                      <p className="text-xs text-amber-800 font-semibold">
                        Este comercio aún no vinculó su cuenta de Mercado Pago. Disponible pago por
                        Transferencia Bancaria.
                      </p>
                    )}
                  </div>

                  <div
                    onClick={() => handleGatewayChange('BIND')}
                    className={`p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                      gateway === 'BIND'
                        ? 'border-[#1a237e] bg-[#1a237e]/5'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-0.5">
                      <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        🏦 Transferencia Bancaria (QR / CVU)
                      </h3>
                      <div
                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                          gateway === 'BIND' ? 'border-[#1a237e]' : 'border-slate-300'
                        }`}
                      >
                        {gateway === 'BIND' && (
                          <div className="w-2 h-2 bg-[#1a237e] rounded-full" />
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-slate-600">
                      Pagá desde cualquier banco o billetera sin recargos financieros de tarjeta.
                    </p>
                  </div>
                </div>
              </div>

              {showInlineBrick && (
                <MercadoPagoBrickView
                  productId={checkoutData.id}
                  variantId={selectedVariantId}
                  quantity={safeQuantity}
                  amount={breakdown.buyerTotal}
                  deliveryType={deliveryType}
                  addressId={selectedAddressId || undefined}
                  onPaymentSuccess={handleBrickSuccess}
                  onPaymentError={handleBrickError}
                />
              )}
            </div>

            <OrderSummaryCard
              checkoutData={checkoutData}
              quantity={safeQuantity}
              maxQuantity={maxQuantity}
              onQuantityChange={handleQuantityChange}
              deliveryType={deliveryType}
              gateway={gateway}
              breakdown={breakdown}
              showInlineBrick={showInlineBrick}
              isProcessing={isProcessing}
              onConfirmOrder={handleConfirmOrder}
            />
          </div>
        )}
      </div>
    </main>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[calc(100vh-56px)] bg-slate-50 flex items-center justify-center">
          <p className="text-[#1a237e] font-bold animate-pulse">Cargando Checkout Seguro...</p>
        </div>
      }
    >
      <CheckoutPageContent />
    </Suspense>
  );
}