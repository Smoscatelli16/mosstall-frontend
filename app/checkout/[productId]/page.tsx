// app/checkout/[productId]/page.tsx
"use client";

import { Suspense } from 'react';
import { useCheckoutController } from './useCheckoutController';
import TransferQrView from './TransferQrView';
import OrderSummaryCard from './OrderSummaryCard';
import MercadoPagoBrickView from './MercadoPagoBrickView';
import DeliveryAddressSection from './DeliveryAddressSection';
import {
  BrickSuccessView,
  ClassifiedCheckoutView,
  UsdCheckoutView,
} from './CheckoutSpecialViews';

function CheckoutPageContent() {
  const {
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
  } = useCheckoutController();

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