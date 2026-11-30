// app/checkout/[productId]/page.tsx
"use client";

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import {
  BindTransferData,
  CheckoutData,
  Coordinates,
  DeliveryType,
  PaymentGateway,
  formatARS,
} from './types';
import { useCheckoutTelemetry } from './useCheckoutTelemetry';
import TransferQrView from './TransferQrView';
import OrderSummaryCard from './OrderSummaryCard';

const API_BASE = 'https://mosstall-desa-production.up.railway.app/api';

export default function CheckoutPage() {
  const router = useRouter();
  const params = useParams();
  const genericId = params?.productId as string;

  const [checkoutData, setCheckoutData] = useState<CheckoutData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Selección del Riel de Pago
  const [gateway, setGateway] = useState<PaymentGateway>('MERCADO_PAGO');
  const [isProcessing, setIsProcessing] = useState(false);
  const [bindResponse, setBindResponse] = useState<BindTransferData | null>(null);

  // Estados de Logística
  const [deliveryType, setDeliveryType] = useState<DeliveryType>('PICKUP');
  const [shippingAddress, setShippingAddress] = useState('');
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);
  const [shippingCost, setShippingCost] = useState(0);
  const [shippingDistanceKm, setShippingDistanceKm] = useState<number | null>(null);
  const [isCalculatingShipping, setIsCalculatingShipping] = useState(false);
  const [shippingError, setShippingError] = useState<string | null>(null);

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
          currentData = {
            type: 'PRODUCT',
            id: product.id,
            title: product.title,
            price: product.price,
            image: product.images[0],
            sellerName: product.store?.name || product.creator?.name || 'Tienda Oficial',
            storeId: product.storeId,
          };
          setCheckoutData(currentData);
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
            };
            setCheckoutData(currentData);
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

  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      setShippingError('Tu navegador no soporta geolocalización.');
      return;
    }
    setIsCalculatingShipping(true);
    setShippingError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setCoordinates({ latitude, longitude });
        setShippingAddress('Ubicación actual obtenida por GPS');
        calculateShippingCost(latitude, longitude);
      },
      () => {
        setShippingError('Por favor permite el acceso a tu ubicación para calcular el costo de envío.');
        setIsCalculatingShipping(false);
      },
      { enableHighAccuracy: true }
    );
  };

  const calculateShippingCost = async (lat: number, lng: number) => {
    try {
      const res = await fetch(`${API_BASE}/shipping/calculate-cost`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: checkoutData?.storeId,
          destinationCoords: { latitude: lat, longitude: lng },
        }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Error al cotizar el envío.');
      setShippingCost(data.totalShippingCost);
      setShippingDistanceKm(data.distanceKm ?? null);
      trackShippingCalculated(data.distanceKm, data.totalShippingCost, lat, lng);
    } catch (err: any) {
      setShippingError(err.message);
      setShippingCost(0);
      setShippingDistanceKm(null);
    } finally {
      setIsCalculatingShipping(false);
    }
  };

  const handleGatewayChange = (newGateway: PaymentGateway) => {
    setGateway(newGateway);
    trackPaymentMethodSelected(newGateway);
  };

  const handleChangePaymentMethod = () => {
    setBindResponse(null);
    setIsProcessing(false);
    setError(null);
    resetCheckoutCompletion();
  };

  const calculateTotal = (basePrice: number, selectedGateway: PaymentGateway) => {
    const subtotal = basePrice + (deliveryType === 'SHIPPING' ? shippingCost : 0);
    if (selectedGateway === 'MERCADO_PAGO') return subtotal / 0.9051;
    return subtotal / 0.95;
  };

  const handleConfirmOrder = async () => {
    const token = localStorage.getItem('token');
    if (!token) return router.push('/login');

    if (deliveryType === 'SHIPPING' && (!coordinates || shippingCost === 0)) {
      setError('Debes obtener tu ubicación para calcular el envío antes de continuar.');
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
      shippingAddress: deliveryType === 'SHIPPING' ? shippingAddress : undefined,
      shippingCoordinates: deliveryType === 'SHIPPING' ? coordinates : undefined,
      shippingCost: deliveryType === 'SHIPPING' ? shippingCost : 0,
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

      trackCheckoutCompleted(
        checkoutData?.id,
        calculateTotal(checkoutData!.price, gateway),
        gateway,
        deliveryType
      );

      if (gateway === 'MERCADO_PAGO' && data.paymentUrl) {
        window.location.href = data.paymentUrl;
      } else if (gateway === 'BIND' && data.bindData) {
        setBindResponse({
          ...data.bindData,
          transactionId: data.id || data.transactionId || data.bindData.transactionId,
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

  // Desglose financiero coherente al centavo (Task 56B.4)
  const subtotalProducts = checkoutData.price;
  const currentShippingCost = deliveryType === 'SHIPPING' ? shippingCost : 0;
  const baseSubtotal = subtotalProducts + currentShippingCost;
  const bindTotal = baseSubtotal / 0.95;
  const fideicomisoFee = bindTotal - baseSubtotal;
  const totalToPay = calculateTotal(subtotalProducts, gateway);
  const mercadoPagoFee = gateway === 'MERCADO_PAGO' ? totalToPay - bindTotal : 0;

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
            fallbackTotal={totalToPay}
            onChangePaymentMethod={handleChangePaymentMethod}
            onGoToDashboard={() => router.push('/dashboard')}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
            <div className="lg:col-span-7 space-y-4">
              {/* Forma de Entrega */}
              <div className="bg-white p-4 md:p-5 rounded-2xl border border-slate-200 shadow-sm">
                <h2 className="text-base font-black text-slate-900 border-b border-slate-100 pb-2.5 mb-3.5">
                  Forma de Entrega
                </h2>

                <div className="grid grid-cols-2 gap-3">
                  <div
                    onClick={() => setDeliveryType('PICKUP')}
                    className={`p-3 rounded-xl border-2 cursor-pointer transition-all flex flex-col items-center text-center ${
                      deliveryType === 'PICKUP'
                        ? 'border-[#1a237e] bg-[#1a237e]/5'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <span className="text-xl mb-1">🏪</span>
                    <h3 className="font-bold text-slate-900 text-xs sm:text-sm">Retiro en Local</h3>
                    <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">Gratis</p>
                  </div>

                  <div
                    onClick={() => setDeliveryType('SHIPPING')}
                    className={`p-3 rounded-xl border-2 cursor-pointer transition-all flex flex-col items-center text-center ${
                      deliveryType === 'SHIPPING'
                        ? 'border-[#1a237e] bg-[#1a237e]/5'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <span className="text-xl mb-1">🛵</span>
                    <h3 className="font-bold text-slate-900 text-xs sm:text-sm">
                      Envío Neo Mandados
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">Cálculo dinámico</p>
                  </div>
                </div>

                {deliveryType === 'SHIPPING' && (
                  <div className="mt-3.5 animate-in slide-in-from-top-2 duration-200 bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wide mb-1.5">
                        Dirección de Entrega
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={shippingAddress}
                          onChange={(e) => setShippingAddress(e.target.value)}
                          placeholder="Ej: San Lorenzo 1234, Posadas"
                          className="w-full bg-white border border-slate-300 text-slate-900 text-sm rounded-lg px-3 py-2 outline-none focus:border-[#1a237e] focus:ring-2 focus:ring-[#1a237e]/15 transition-colors"
                        />
                        <button
                          type="button"
                          onClick={handleGetLocation}
                          className="bg-[#1a237e] hover:bg-[#121858] text-white text-xs font-bold px-3.5 py-2 rounded-lg flex items-center justify-center transition-colors shrink-0"
                          title="Usar mi ubicación actual"
                        >
                          📍 GPS
                        </button>
                      </div>
                    </div>

                    {shippingError && (
                      <p className="text-[#d50000] text-xs font-bold">{shippingError}</p>
                    )}

                    {isCalculatingShipping ? (
                      <div className="flex items-center gap-2.5 text-[#1a237e] text-xs font-bold">
                        <div className="w-3.5 h-3.5 border-2 border-[#1a237e] border-t-transparent rounded-full animate-spin"></div>
                        Calculando tarifa con Neo Mandados...
                      </div>
                    ) : (
                      coordinates && (
                        <div className="flex justify-between items-center bg-[#1a237e]/5 px-3 py-2 rounded-lg border border-[#1a237e]/20">
                          <span className="text-xs font-semibold text-slate-700">
                            Costo de Envío Estimado:
                          </span>
                          <span className="text-sm font-black text-[#1a237e]">
                            ${formatARS(shippingCost)}
                          </span>
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>

              {/* Medio de Pago */}
              <div className="bg-white p-4 md:p-5 rounded-2xl border border-slate-200 shadow-sm">
                <h2 className="text-base font-black text-slate-900 border-b border-slate-100 pb-2.5 mb-3.5">
                  Medio de Pago
                </h2>

                <div className="space-y-2.5">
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
                        🏦 Transferencia Bancaria
                      </h3>
                      <div
                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                          gateway === 'BIND' ? 'border-[#1a237e]' : 'border-slate-300'
                        }`}
                      >
                        {gateway === 'BIND' && <div className="w-2 h-2 bg-[#1a237e] rounded-full" />}
                      </div>
                    </div>
                    <p className="text-xs text-slate-600">
                      Paga desde cualquier banco o billetera. Cero costos de pasarela.
                    </p>
                  </div>

                  <div
                    onClick={() => handleGatewayChange('MERCADO_PAGO')}
                    className={`p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                      gateway === 'MERCADO_PAGO'
                        ? 'border-[#1a237e] bg-[#1a237e]/5'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-0.5">
                      <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        💳 Tarjeta / Mercado Pago
                      </h3>
                      <div
                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                          gateway === 'MERCADO_PAGO' ? 'border-[#1a237e]' : 'border-slate-300'
                        }`}
                      >
                        {gateway === 'MERCADO_PAGO' && (
                          <div className="w-2 h-2 bg-[#1a237e] rounded-full" />
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-slate-600">
                      Aplica recargo de procesamiento de pasarela (~4,5%).
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Resumen de la Orden */}
            <OrderSummaryCard
              checkoutData={checkoutData}
              deliveryType={deliveryType}
              gateway={gateway}
              shippingCost={shippingCost}
              subtotalProducts={subtotalProducts}
              fideicomisoFee={fideicomisoFee}
              mercadoPagoFee={mercadoPagoFee}
              totalToPay={totalToPay}
              isProcessing={isProcessing}
              onConfirmOrder={handleConfirmOrder}
            />
          </div>
        )}
      </div>
    </main>
  );
}