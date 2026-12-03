// app/checkout/[productId]/OrderSummaryCard.tsx
"use client";

import { CheckoutBreakdown, CheckoutData, DeliveryType, PaymentGateway, formatARS } from './types';

interface OrderSummaryCardProps {
  checkoutData: CheckoutData;
  quantity: number;
  maxQuantity: number;
  onQuantityChange?: (nextQty: number) => void;
  deliveryType: DeliveryType;
  gateway: PaymentGateway;
  breakdown: CheckoutBreakdown;
  showInlineBrick: boolean;
  isProcessing: boolean;
  onConfirmOrder: () => void;
}

export default function OrderSummaryCard({
  checkoutData,
  quantity,
  maxQuantity,
  onQuantityChange,
  deliveryType,
  gateway,
  breakdown,
  showInlineBrick,
  isProcessing,
  onConfirmOrder,
}: OrderSummaryCardProps) {
  const canAdjustQuantity =
    checkoutData.type === 'PRODUCT' && maxQuantity > 1 && typeof onQuantityChange === 'function';

  return (
    <div className="lg:col-span-5">
      <div className="bg-white rounded-2xl p-4 md:p-5 border border-slate-200 shadow-sm sticky top-20">
        <h2 className="text-base font-black text-slate-900 border-b border-slate-100 pb-2.5 mb-4">
          Resumen de la Orden
        </h2>

        <div className="flex gap-3 mb-4 items-center">
          <div className="w-14 h-14 bg-slate-100 border border-slate-200 rounded-xl overflow-hidden shrink-0 flex items-center justify-center">
            {checkoutData.image ? (
              <img
                src={checkoutData.image}
                alt={checkoutData.title}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
              />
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
                Vendido por{' '}
                <span className="font-semibold text-slate-700">{checkoutData.sellerName}</span>
              </p>
            ) : (
              <span className="mt-1 px-2 py-0.5 bg-purple-100 text-purple-700 text-[10px] rounded uppercase font-bold inline-block w-fit">
                Mercado Inverso
              </span>
            )}
          </div>
        </div>

        {/* Control compacto de unidades en Checkout (Task 64B.2) */}
        {canAdjustQuantity && (
          <div className="mb-4 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-black text-slate-800">Unidades</p>
              <p className="text-[10px] text-slate-500 font-semibold">
                ${formatARS(checkoutData.price)} c/u · Máx. {maxQuantity}
              </p>
            </div>
            <div className="inline-flex items-center bg-white border border-slate-200 rounded-lg overflow-hidden shrink-0">
              <button
                type="button"
                onClick={() => onQuantityChange(Math.max(1, quantity - 1))}
                disabled={isProcessing || quantity <= 1}
                aria-label="Restar unidad"
                className="w-8 h-8 flex items-center justify-center text-sm font-black text-[#1a237e] hover:bg-indigo-50 disabled:opacity-35 disabled:cursor-not-allowed"
              >
                −
              </button>
              <span className="w-8 text-center text-xs font-black text-slate-900 select-none">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => onQuantityChange(Math.min(maxQuantity, quantity + 1))}
                disabled={isProcessing || quantity >= maxQuantity}
                aria-label="Sumar unidad"
                className="w-8 h-8 flex items-center justify-center text-sm font-black text-[#1a237e] hover:bg-indigo-50 disabled:opacity-35 disabled:cursor-not-allowed"
              >
                +
              </button>
            </div>
          </div>
        )}

        {/* Desglose Financiero Oficial (Brief #060 + Cantidad #064B) */}
        <div className="space-y-2.5 mb-4 text-xs sm:text-sm border-t border-slate-100 pt-3.5">
          <div className="flex justify-between text-slate-700 gap-2">
            <span>
              {quantity > 1
                ? `Subtotal (${quantity} u. × $${formatARS(checkoutData.price)})`
                : 'Subtotal (Producto)'}
            </span>
            <span className="font-semibold shrink-0">${formatARS(breakdown.productPrice)}</span>
          </div>

          <div className="flex justify-between text-slate-700">
            <span>{deliveryType === 'SHIPPING' ? 'Envío (Neo Mandados)' : 'Retiro en Local'}</span>
            {deliveryType === 'SHIPPING' ? (
              <span className="font-semibold text-[#1a237e]">
                + ${formatARS(breakdown.shippingCost)}
              </span>
            ) : (
              <span className="font-bold text-emerald-700">Gratis</span>
            )}
          </div>

          <div className="flex justify-between items-center text-slate-600">
            <span>Cargo de servicio (5%)</span>
            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
              A cargo del vendedor
            </span>
          </div>

          <div className="flex justify-between text-slate-700">
            <span>Impuesto sobre cargo de servicio</span>
            <span className="font-semibold">+ ${formatARS(breakdown.buyerServiceTax)}</span>
          </div>

          {gateway === 'MERCADO_PAGO' && breakdown.gatewayFinancialFee > 0 && (
            <div className="flex justify-between text-[#d50000] border-t border-slate-100 pt-2.5">
              <span>Costo financiero de pasarela</span>
              <span className="font-semibold">+ ${formatARS(breakdown.gatewayFinancialFee)}</span>
            </div>
          )}
        </div>

        <div className="border-t border-slate-200 pt-3.5 mb-5 flex items-baseline justify-between">
          <span className="text-slate-500 font-bold uppercase tracking-wider text-xs">
            Total a Pagar
          </span>
          <span className="text-3xl font-black text-[#1a237e] tracking-tight">
            ${formatARS(breakdown.buyerTotal)}
          </span>
        </div>

        {showInlineBrick ? (
          <div className="w-full bg-blue-50 border border-blue-200 text-[#1a237e] rounded-xl px-4 py-3 text-xs font-bold text-center">
            Completá los datos y confirmá el pago en el formulario de Mercado Pago
          </div>
        ) : (
          <button
            type="button"
            onClick={onConfirmOrder}
            disabled={isProcessing || (deliveryType === 'SHIPPING' && breakdown.shippingCost === 0)}
            className="w-full bg-[#1a237e] hover:bg-[#121858] disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-black py-3 rounded-xl text-base shadow-md shadow-[#1a237e]/20 disabled:shadow-none transition-all active:scale-[0.98]"
          >
            {isProcessing ? 'Procesando...' : 'Confirmar y Pagar'}
          </button>
        )}
      </div>
    </div>
  );
}