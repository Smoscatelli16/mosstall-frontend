// src/app/checkout/[productId]/page.tsx
"use client";

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import posthog from 'posthog-js';

type CheckoutData = {
  type: 'PRODUCT' | 'TRANSACTION';
  id: string;
  title: string;
  price: number;
  image?: string;
  sellerName: string;
  storeId?: string;
};

// Formateador monetario estricto a 2 decimales (Task 56B.4)
const formatARS = (amount: number): string =>
  new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);

export default function CheckoutPage() {
  const router = useRouter();
  const params = useParams();

  const genericId = params?.productId as string;

  const [checkoutData, setCheckoutData] = useState<CheckoutData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Selección del Riel de Pago
  const [gateway, setGateway] = useState<'MERCADO_PAGO' | 'BIND'>('MERCADO_PAGO');
  const [isProcessing, setIsProcessing] = useState(false);
  const [bindResponse, setBindResponse] = useState<any>(null);
  const [copiedField, setCopiedField] = useState<'amount' | 'cbu' | 'alias' | null>(null);

  // Estados de Logística
  const [deliveryType, setDeliveryType] = useState<'PICKUP' | 'SHIPPING'>('PICKUP');
  const [shippingAddress, setShippingAddress] = useState('');
  const [coordinates, setCoordinates] = useState<{ latitude: number; longitude: number } | null>(null);
  const [shippingCost, setShippingCost] = useState(0);
  const [shippingDistanceKm, setShippingDistanceKm] = useState<number | null>(null);
  const [isCalculatingShipping, setIsCalculatingShipping] = useState(false);
  const [shippingError, setShippingError] = useState<string | null>(null);

  // Banderas para evitar falsos positivos o disparos duplicados de abandono
  const hasCompletedCheckout = useRef(false);
  const hasTrackedAbandonment = useRef(false);

  const handleCopy = async (text: string, field: 'amount' | 'cbu' | 'alias') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Silencioso si el navegador bloquea clipboard
    }
  };

  useEffect(() => {
    if (!genericId) return;

    const fetchCheckoutData = async () => {
      const token = localStorage.getItem('token');
      try {
        let currentData: CheckoutData | null = null;
        const prodRes = await fetch(`https://mosstall-desa-production.up.railway.app/api/products/${genericId}`);
        if (prodRes.ok) {
          const product = await prodRes.json();
          currentData = {
            type: 'PRODUCT',
            id: product.id,
            title: product.title,
            price: product.price,
            image: product.images[0],
            sellerName: product.store?.name || product.creator?.name || 'Tienda Oficial',
            storeId: product.storeId
          };
          setCheckoutData(currentData);
        } else if (token) {
          const txRes = await fetch(`https://mosstall-desa-production.up.railway.app/api/transactions/${genericId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (txRes.ok) {
            const tx = await txRes.json();
            if (tx.state !== 'PENDING') throw new Error("Esta transacción ya no está pendiente de pago.");

            currentData = {
              type: 'TRANSACTION',
              id: tx.id,
              title: tx.product?.title || 'Acuerdo de Mercado Inverso',
              price: Number(tx.targetNetAmount || tx.amount),
              sellerName: 'Acuerdo Privado',
              storeId: tx.product?.storeId
            };
            setCheckoutData(currentData);
          }
        }

        if (!currentData) throw new Error('No se pudo cargar la información de pago. Verifica el enlace.');

        posthog.capture('checkout_started', {
          product_id: currentData.id,
          product_type: currentData.type,
          price: currentData.price
        });
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchCheckoutData();
  }, [genericId]);

  // Telemetría de abandono y sensibilidad logística (Task 56.3)
  const triggerAbandonmentTelemetry = useCallback(() => {
    if (!checkoutData || hasCompletedCheckout.current || hasTrackedAbandonment.current) {
      return;
    }
    hasTrackedAbandonment.current = true;

    const hasCalculatedShipping = deliveryType === 'SHIPPING' && shippingCost > 0;
    const subtotal = checkoutData.price;
    const logisticStressRatio = hasCalculatedShipping && subtotal > 0
      ? Number(((shippingCost / subtotal) * 100).toFixed(2))
      : 0;

    posthog.capture('checkout_abandoned', {
      product_id: checkoutData.id,
      stage_reached: hasCalculatedShipping ? 'shipping_calculated' : 'initial',
      ...(hasCalculatedShipping ? { logistic_stress_ratio: logisticStressRatio } : {})
    });

    if (hasCalculatedShipping) {
      posthog.capture('logistic_abandonment', {
        product_id: checkoutData.id,
        shipping_cost: shippingCost,
        subtotal: subtotal,
        distance_km: shippingDistanceKm,
        logistic_stress_ratio: logisticStressRatio
      });
    }
  }, [checkoutData, deliveryType, shippingCost, shippingDistanceKm]);

  useEffect(() => {
    window.addEventListener('beforeunload', triggerAbandonmentTelemetry);
    return () => {
      window.removeEventListener('beforeunload', triggerAbandonmentTelemetry);
      triggerAbandonmentTelemetry();
    };
  }, [triggerAbandonmentTelemetry]);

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
      const res = await fetch('https://mosstall-desa-production.up.railway.app/api/shipping/calculate-cost', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: checkoutData?.storeId,
          destinationCoords: { latitude: lat, longitude: lng }
        })
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Error al cotizar el envío.');
      setShippingCost(data.totalShippingCost);
      setShippingDistanceKm(data.distanceKm ?? null);

      posthog.capture('shipping_calculated', {
        distance_km: data.distanceKm,
        shipping_cost: data.totalShippingCost,
        destination_lat: lat,
        destination_lng: lng
      });
    } catch (err: any) {
      setShippingError(err.message);
      setShippingCost(0);
      setShippingDistanceKm(null);
    } finally {
      setIsCalculatingShipping(false);
    }
  };

  const handleGatewayChange = (newGateway: 'MERCADO_PAGO' | 'BIND') => {
    setGateway(newGateway);
    posthog.capture('payment_method_selected', { method: newGateway });
  };

  const calculateTotal = (basePrice: number, selectedGateway: string) => {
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
      ...(checkoutData?.type === 'PRODUCT' ? { productId: checkoutData.id } : { transactionId: checkoutData?.id }),
      paymentGateway: gateway,
      deliveryType,
      shippingAddress: deliveryType === 'SHIPPING' ? shippingAddress : undefined,
      shippingCoordinates: deliveryType === 'SHIPPING' ? coordinates : undefined,
      shippingCost: deliveryType === 'SHIPPING' ? shippingCost : 0
    };

    try {
      const res = await fetch('https://mosstall-desa-production.up.railway.app/api/transactions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(requestBody)
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Error al iniciar el pago.');

      hasCompletedCheckout.current = true;

      posthog.capture('checkout_completed', {
        product_id: checkoutData?.id,
        total_amount: Number(calculateTotal(checkoutData!.price, gateway).toFixed(2)),
        payment_gateway: gateway,
        delivery_type: deliveryType
      });

      if (gateway === 'MERCADO_PAGO' && data.paymentUrl) {
        window.location.href = data.paymentUrl;
      } else if (gateway === 'BIND' && data.bindData) {
        setBindResponse(data.bindData);
      } else {
        throw new Error("Respuesta inválida del servidor.");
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
    <main className="min-h-[calc(100vh-56px)] bg-slate-50 text-slate-900 py-5 px-4 font-sans">
      <div className="container mx-auto max-w-5xl">

        {/* Encabezado Compacto */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-4">
          <h1 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight">
            Pago Seguro
          </h1>
          <p className="text-slate-600 text-xs font-semibold flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-full border border-slate-200 w-fit">
            <span>🔒</span> Protegido por el Fideicomiso Mission Vende
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-[#d50000] text-xs font-bold text-center animate-in fade-in">
            {error}
          </div>
        )}

        {bindResponse ? (
          /* --- VISTA DE TRANSFERENCIA / QR EN 2 COLUMNAS (Task 56B.4) --- */
          <div className="bg-white rounded-2xl p-6 md:p-8 border border-slate-200 shadow-sm max-w-4xl mx-auto animate-in fade-in zoom-in-95">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 items-center">

              {/* Columna Izquierda: Título + QR */}
              <div className="flex flex-col items-center text-center md:border-r md:border-slate-200 md:pr-6">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1a237e]/10 text-[#1a237e] text-[11px] font-black uppercase tracking-wider mb-3">
                  🏦 Transferencia Bancaria
                </span>
                <h2 className="text-xl md:text-2xl font-black text-slate-900 mb-1.5">
                  Transfiere con tu banco
                </h2>
                <p className="text-slate-600 text-xs leading-relaxed mb-5 max-w-xs">
                  Escanea el código QR o copia el CVU/Alias para transferir el monto exacto indicado.
                </p>

                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 shadow-inner inline-flex items-center justify-center">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(bindResponse.cbu)}`}
                    alt="Código QR Transferencia"
                    className="w-48 h-48 rounded-lg bg-white p-1"
                  />
                </div>
              </div>

              {/* Columna Derecha: Datos Copiables + CTA */}
              <div className="space-y-3.5">
                {/* Monto Exacto */}
                <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">
                      Monto exacto a transferir
                    </p>
                    <p className="text-2xl font-black text-[#1a237e] tracking-tight">
                      ${formatARS(Number(bindResponse.amountToPay))}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(Number(bindResponse.amountToPay).toFixed(2), 'amount')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors shrink-0 ${
                      copiedField === 'amount'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-700 hover:border-[#1a237e] hover:text-[#1a237e]'
                    }`}
                  >
                    {copiedField === 'amount' ? 'Copiado ✓' : 'Copiar'}
                  </button>
                </div>

                {/* CBU / CVU */}
                <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">
                      CBU / CVU Fideicomiso
                    </p>
                    <p className="font-mono text-slate-900 text-sm font-bold tracking-wider truncate mt-0.5 select-all">
                      {bindResponse.cbu}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(String(bindResponse.cbu), 'cbu')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors shrink-0 ${
                      copiedField === 'cbu'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-700 hover:border-[#1a237e] hover:text-[#1a237e]'
                    }`}
                  >
                    {copiedField === 'cbu' ? 'Copiado ✓' : 'Copiar'}
                  </button>
                </div>

                {/* Alias */}
                <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">
                      Alias
                    </p>
                    <p className="text-slate-900 font-bold text-sm truncate mt-0.5 select-all">
                      {bindResponse.alias}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(String(bindResponse.alias), 'alias')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors shrink-0 ${
                      copiedField === 'alias'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-700 hover:border-[#1a237e] hover:text-[#1a237e]'
                    }`}
                  >
                    {copiedField === 'alias' ? 'Copiado ✓' : 'Copiar'}
                  </button>
                </div>

                <button
                  onClick={() => router.push('/dashboard')}
                  className="w-full bg-[#1a237e] hover:bg-[#121858] text-white font-black py-3 rounded-xl text-sm shadow-md shadow-[#1a237e]/20 transition-all active:scale-[0.98] mt-1"
                >
                  Ya realicé la transferencia
                </button>
                <p className="text-[11px] text-slate-500 text-center">
                  La operación se aprobará automáticamente al acreditarse los fondos.
                </p>
              </div>
            </div>
          </div>
        ) : (
          /* --- CHECKOUT PRINCIPAL EN LIGHT MODE COMPACTO --- */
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
                    <h3 className="font-bold text-slate-900 text-xs sm:text-sm">Envío Neo Mandados</h3>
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
                          <span className="text-xs font-semibold text-slate-700">Costo de Envío Estimado:</span>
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
                        {gateway === 'MERCADO_PAGO' && <div className="w-2 h-2 bg-[#1a237e] rounded-full" />}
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
            <div className="lg:col-span-5">
              <div className="bg-white rounded-2xl p-4 md:p-5 border border-slate-200 shadow-sm sticky top-20">
                <h2 className="text-base font-black text-slate-900 border-b border-slate-100 pb-2.5 mb-4">
                  Resumen de la Orden
                </h2>

                <div className="flex gap-3 mb-4 items-center">
                  <div className="w-14 h-14 bg-slate-100 border border-slate-200 rounded-xl overflow-hidden shrink-0 flex items-center justify-center">
                    {checkoutData.image ? (
                      <img src={checkoutData.image} alt={checkoutData.title} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xl">🤝</span>
                    )}
                  </div>
                  <div className="flex flex-col justify-center min-w-0">
                    <h3 className="font-bold text-slate-900 text-sm line-clamp-2 leading-snug">
                      {checkoutData.title}
                    </h3>
                    {checkoutData.type === 'PRODUCT' ? (
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        Vendido por <span className="font-semibold text-slate-700">{checkoutData.sellerName}</span>
                      </p>
                    ) : (
                      <span className="mt-1 px-2 py-0.5 bg-purple-100 text-purple-700 text-[10px] rounded uppercase font-bold inline-block w-fit">
                        Mercado Inverso
                      </span>
                    )}
                  </div>
                </div>

                {/* Desglose Financiero Exacto */}
                <div className="space-y-2.5 mb-4 text-xs sm:text-sm border-t border-slate-100 pt-3.5">
                  <div className="flex justify-between text-slate-700">
                    <span>Subtotal (Producto)</span>
                    <span className="font-semibold">${formatARS(subtotalProducts)}</span>
                  </div>

                  {deliveryType === 'SHIPPING' && (
                    <div className="flex justify-between text-[#1a237e] font-semibold">
                      <span>Envío Neo Mandados</span>
                      <span>+ ${formatARS(shippingCost)}</span>
                    </div>
                  )}

                  <div className="flex justify-between text-slate-600">
                    <span>Cargo de Fideicomiso (5%)</span>
                    <span className="font-semibold">+ ${formatARS(fideicomisoFee)}</span>
                  </div>

                  {gateway === 'MERCADO_PAGO' && (
                    <div className="flex justify-between text-[#d50000] border-t border-slate-100 pt-2.5">
                      <span>Cargos Mercado Pago</span>
                      <span className="font-semibold">+ ${formatARS(mercadoPagoFee)}</span>
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-200 pt-3.5 mb-5 flex items-baseline justify-between">
                  <span className="text-slate-500 font-bold uppercase tracking-wider text-xs">
                    Total a Pagar
                  </span>
                  <span className="text-3xl font-black text-[#1a237e] tracking-tight">
                    ${formatARS(totalToPay)}
                  </span>
                </div>

                <button
                  onClick={handleConfirmOrder}
                  disabled={isProcessing || (deliveryType === 'SHIPPING' && shippingCost === 0)}
                  className="w-full bg-[#1a237e] hover:bg-[#121858] disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-black py-3 rounded-xl text-base shadow-md shadow-[#1a237e]/20 disabled:shadow-none transition-all active:scale-[0.98]"
                >
                  {isProcessing ? 'Procesando...' : 'Confirmar y Pagar'}
                </button>
              </div>
            </div>

          </div>
        )}
      </div>
    </main>
  );
}