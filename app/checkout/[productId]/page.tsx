// src/app/checkout/[productId]/page.tsx
"use client";

import { useState, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import {
  BindTransferData,
  CheckoutBreakdown,
  CheckoutData,
  Coordinates,
  DeliveryType,
  PaymentGateway,
  calculateLocalBreakdown,
} from './types';
import { useCheckoutTelemetry } from './useCheckoutTelemetry';
import TransferQrView from './TransferQrView';
import OrderSummaryCard from './OrderSummaryCard';
import MercadoPagoBrickView from './MercadoPagoBrickView';
import DeliveryAddressSection from './DeliveryAddressSection';

const API_BASE = 'https://mosstall-desa-production.up.railway.app/api';

export default function CheckoutPage() {
  const router = useRouter();
  const params = useParams();
  const genericId = params?.productId as string;

  const [checkoutData, setCheckoutData] = useState<CheckoutData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Estado Split OAuth & Cotización exacta del backend
  const [isMpSplitEnabled, setIsMpSplitEnabled] = useState<boolean>(false);
  const [serverBreakdown, setServerBreakdown] = useState<CheckoutBreakdown | null>(null);

  // Selección del Riel de Pago
  const [gateway, setGateway] = useState<PaymentGateway>('MERCADO_PAGO');
  const [isProcessing, setIsProcessing] = useState(false);
  const [bindResponse, setBindResponse] = useState<BindTransferData | null>(null);
  const [brickSuccessState, setBrickSuccessState] = useState<{
    status: 'approved' | 'pending';
    transactionId?: string;
  } | null>(null);

  // Estados de Logística (Flujo Domicilios estilo Mercado Libre)
  const [deliveryType, setDeliveryType] = useState<DeliveryType>('PICKUP');
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [shippingAddress, setShippingAddress] = useState('');
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);
  const [shippingCost, setShippingCost] = useState(0);
  const [shippingDistanceKm, setShippingDistanceKm] = useState<number | null>(null);

  // Telemetría PostHog desacoplada (Briefs #055 y #056)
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

    const fetchCheckoutData = async () => {
      const token = localStorage.getItem('token');
      try {
        let currentData: CheckoutData | null = null;
        const prodRes = await fetch(`${API_BASE}/products/${genericId}`);

        if (prodRes.ok) {
          const product = await prodRes.json();
          const mpConnected = Boolean(product.store?.isMpConnected);
          currentData = {
            type: 'PRODUCT',
            id: product.id,
            title: product.title,
            price: product.price,
            image: product.images[0],
            sellerName: product.store?.name || product.creator?.name || 'Tienda Oficial',
            storeId: product.storeId,
            isMpConnected: mpConnected,
          };
          setCheckoutData(currentData);
          setIsMpSplitEnabled(mpConnected);
          if (!mpConnected) {
            setGateway('BIND');
          }
        } else if (token) {
          const txRes = await fetch(`${API_BASE}/transactions/${genericId}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (txRes.ok) {
            const tx = await txRes.json();
            if (tx.state !== 'PENDING') {
              throw new Error('Esta transacción ya no está pendiente de pago.');
            }

            currentData = {
              type: 'TRANSACTION',
              id: tx.id,
              title: tx.product?.title || 'Acuerdo de Mercado Inverso',
              price: Number(tx.targetNetAmount || tx.amount),
              sellerName: 'Acuerdo Privado',
              storeId: tx.product?.storeId,
              isMpConnected: false,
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
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchCheckoutData();
  }, [genericId]);

  // Sincronización con /api/payments/mp/quote para exactitud al centavo y estado Split OAuth
  useEffect(() => {
    if (!checkoutData || checkoutData.type !== 'PRODUCT') return;
    const token = localStorage.getItem('token');
    if (!token) return;

    const currentShipping = deliveryType === 'SHIPPING' ? shippingCost : 0;

    const syncQuote = async () => {
      try {
        const res = await fetch(`${API_BASE}/payments/mp/quote`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            productId: checkoutData.id,
            shippingCost: currentShipping,
            applyGatewaySurcharge: gateway === 'MERCADO_PAGO',
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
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
  }, [checkoutData, deliveryType, shippingCost, gateway]);

  const handleQuoteReady = useCallback(
    (payload: {
      addressId: string;
      addressLabel: string;
      coordinates: Coordinates;
      shippingCost: number;
      distanceKm: number | null;
    }) => {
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
    setSelectedAddressId(null);
    setShippingAddress('');
    setCoordinates(null);
    setShippingCost(0);
    setShippingDistanceKm(null);
  }, []);

  const handleGatewayChange = (newGateway: PaymentGateway) => {
    if (newGateway === 'MERCADO_PAGO' && !isMpSplitEnabled) {
      return;
    }
    setError(null);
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
  const breakdown: CheckoutBreakdown =
    serverBreakdown ||
    calculateLocalBreakdown(
      checkoutData?.price || 0,
      activeShippingCost,
      gateway === 'MERCADO_PAGO'
    );

  const showInlineBrick =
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

  const handleConfirmOrder = async () => {
    const token = localStorage.getItem('token');
    if (!token) return router.push('/login');

    if (deliveryType === 'SHIPPING' && (!selectedAddressId || shippingCost === 0)) {
      setError('Seleccioná o guardá un domicilio de entrega antes de continuar.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    const requestBody = {
      ...(checkoutData?.type === 'PRODUCT'
        ? { productId: checkoutData.id }
        : { transactionId: checkoutData?.id }),
      paymentGateway: gateway,
      deliveryType,
      addressId: deliveryType === 'SHIPPING' ? selectedAddressId : undefined,
      shippingAddress: deliveryType === 'SHIPPING' ? shippingAddress : undefined,
      shippingCoordinates: deliveryType === 'SHIPPING' ? coordinates : undefined,
      shippingCost: activeShippingCost,
    };

    try {
      const res = await fetch(`${API_BASE}/transactions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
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

  if (error && !checkoutData) {
    return (
      <div className="min-h-[calc(100vh-56px)] bg-slate-50 flex items-center justify-center px-4">
        <p className="text-[#d50000] font-bold text-center">{error}</p>
      </div>
    );
  }

  if (!checkoutData) return null;

  if (brickSuccessState) {
    return (
      <main className="min-h-[calc(100vh-56px)] bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 rounded-3xl p-8 max-w-md w-full text-center shadow-sm space-y-4">
          <div className="text-5xl">
            {brickSuccessState.status === 'approved' ? '✅' : '⏳'}
          </div>
          <h1 className="text-2xl font-black text-slate-900">
            {brickSuccessState.status === 'approved'
              ? '¡Pago acreditado con éxito!'
              : 'Pago en proceso de validación'}
          </h1>
          <p className="text-sm text-slate-600">
            {brickSuccessState.status === 'approved'
              ? 'Tu compra ya está protegida por el Fideicomiso Mission Vende y notificamos al comercio.'
              : 'Mercado Pago está validando el pago. Te avisaremos apenas se acredite.'}
          </p>
          <button
            onClick={() =>
              router.push(
                brickSuccessState.transactionId
                  ? `/chat/${brickSuccessState.transactionId}`
                  : '/dashboard'
              )
            }
            className="w-full bg-[#1a237e] hover:bg-[#121858] text-white font-black py-3 rounded-xl text-sm transition-colors"
          >
            Ir al seguimiento de mi compra
          </button>
        </div>
      </main>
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
              {/* Forma de Entrega y Domicilios estilo Mercado Libre */}
              <DeliveryAddressSection
                storeId={checkoutData.storeId}
                deliveryType={deliveryType}
                onDeliveryTypeChange={setDeliveryType}
                selectedAddressId={selectedAddressId}
                shippingCost={shippingCost}
                shippingDistanceKm={shippingDistanceKm}
                onQuoteReady={handleQuoteReady}
                onQuoteReset={handleQuoteReset}
              />

              {/* Medio de Pago */}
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

              {/* Payment Brick embebido (Task 60.3) */}
              {showInlineBrick && (
                <MercadoPagoBrickView
                  productId={checkoutData.id}
                  amount={breakdown.buyerTotal}
                  deliveryType={deliveryType}
                  addressId={selectedAddressId || undefined}
                  onPaymentSuccess={handleBrickSuccess}
                  onPaymentError={handleBrickError}
                />
              )}
            </div>

            {/* Resumen de la Orden */}
            <OrderSummaryCard
              checkoutData={checkoutData}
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