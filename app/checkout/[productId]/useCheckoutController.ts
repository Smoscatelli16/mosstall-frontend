// app/checkout/[productId]/useCheckoutController.ts
"use client";

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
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
import { ClassifiedRedirectInfo } from './CheckoutSpecialViews';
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

export function useCheckoutController() {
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
          const effectiveStock = matchedVariant
            ? Number(matchedVariant.stock)
            : Number(product.stock);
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

  const maxQuantity = checkoutData?.maxQuantity || 1;
  const safeQuantity = clampOrderQuantity(quantity, maxQuantity);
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
  }, [
    checkoutData,
    selectedVariantId,
    safeQuantity,
    deliveryType,
    shippingCost,
    gateway,
    isUsdCheckout,
  ]);

  const handleDeliveryTypeChange = (nextType: DeliveryType) => {
    if (productDeliveryMode === 'DELIVERY_ONLY' && nextType !== 'SHIPPING') return;
    if (productDeliveryMode === 'PICKUP_ONLY' && nextType !== 'PICKUP') return;
    setServerBreakdown(null);
    setDeliveryType(nextType);
  };

  const handleQuantityChange = (nextQty: number) => {
    const clamped = clampOrderQuantity(nextQty, maxQuantity);
    setError(null);
    setServerBreakdown(null);
    setQuantity(clamped);
  };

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

  return {
    router,
    checkoutData,
    selectedVariantId,
    classifiedInfo,
    productDeliveryMode,
    loading,
    error,
    isMpSplitEnabled,
    gateway,
    isProcessing,
    bindResponse,
    brickSuccessState,
    deliveryType,
    selectedAddressId,
    shippingCost,
    shippingDistanceKm,
    maxQuantity,
    safeQuantity,
    isUsdCheckout,
    localSubtotal,
    breakdown,
    showInlineBrick,
    handleDeliveryTypeChange,
    handleQuantityChange,
    handleQuoteReady,
    handleQuoteReset,
    handleGatewayChange,
    handleChangePaymentMethod,
    handleBrickSuccess,
    handleBrickError,
    handleStartUsdAgreement,
    handleConfirmOrder,
  };
}