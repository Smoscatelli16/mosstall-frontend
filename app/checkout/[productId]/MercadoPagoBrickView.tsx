// app/checkout/[productId]/MercadoPagoBrickView.tsx
"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import { initMercadoPago, Payment } from '@mercadopago/sdk-react';
import { DeliveryType, formatARS } from './types';
import { API_BASE, authFetch, getAccessToken } from '../../../lib/authSession';

const MP_PUBLIC_KEY = process.env.NEXT_PUBLIC_MP_PUBLIC_KEY || '';

let mpInitialized = false;

export interface BrickCartLineItem {
  productId: string;
  variantId?: string | null;
  quantity: number;
}

interface MercadoPagoBrickViewProps {
  productId?: string;
  variantId?: string | null;
  quantity?: number;
  items?: BrickCartLineItem[];
  amount: number;
  deliveryType: DeliveryType;
  addressId?: string;
  payerEmail?: string;
  onPaymentSuccess: (payload: {
    status: 'approved' | 'pending';
    transactionId?: string;
  }) => void;
  onPaymentError: (message: string) => void;
}

const buildScopeKey = (
  productId: string | undefined,
  variantId: string | null | undefined,
  quantity: number,
  items: BrickCartLineItem[] | undefined
): string => {
  if (Array.isArray(items) && items.length > 0) {
    return items
      .map((i) => `${i.productId}:${i.variantId || ''}:q${i.quantity}`)
      .join('|');
  }
  return `${productId || 'item'}:${variantId || ''}:q${quantity}`;
};

const buildIdempotencyKey = (scopeKey: string) =>
  `mv_${scopeKey.slice(0, 48)}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

export default function MercadoPagoBrickView({
  productId,
  variantId,
  quantity = 1,
  items,
  amount,
  deliveryType,
  addressId,
  payerEmail,
  onPaymentSuccess,
  onPaymentError,
}: MercadoPagoBrickViewProps) {
  const [sdkReady, setSdkReady] = useState(false);
  const [brickLoading, setBrickLoading] = useState(true);

  const scopeKey = useMemo(
    () => buildScopeKey(productId, variantId, quantity, items),
    [productId, variantId, quantity, items]
  );

  const totalUnits = useMemo(() => {
    if (Array.isArray(items) && items.length > 0) {
      return items.reduce((acc, i) => acc + (Number(i.quantity) || 1), 0);
    }
    return quantity;
  }, [items, quantity]);

  const idempotencyKeyRef = useRef<string>(buildIdempotencyKey(scopeKey));

  useEffect(() => {
    idempotencyKeyRef.current = buildIdempotencyKey(scopeKey);
  }, [scopeKey, amount, deliveryType, addressId]);

  useEffect(() => {
    if (!MP_PUBLIC_KEY) {
      onPaymentError('Falta configurar NEXT_PUBLIC_MP_PUBLIC_KEY en el frontend.');
      return;
    }
    if (!mpInitialized) {
      initMercadoPago(MP_PUBLIC_KEY, { locale: 'es-AR' });
      mpInitialized = true;
    }
    setSdkReady(true);
  }, [onPaymentError]);

  const initialization = useMemo(
    () => ({
      amount: Number(amount.toFixed(2)),
      ...(payerEmail ? { payer: { email: payerEmail } } : {}),
    }),
    [amount, payerEmail]
  );

  const customization = useMemo(
    () => ({
      paymentMethods: {
        creditCard: 'all' as const,
        debitCard: 'all' as const,
        mercadoPago: 'all' as const,
      },
      visual: {
        style: {
          theme: 'flat' as const,
          customVariables: {
            baseColor: '#1a237e',
            textPrimaryColor: '#0f172a',
            textSecondaryColor: '#475569',
            inputBackgroundColor: '#ffffff',
            formBackgroundColor: '#ffffff',
            borderRadiusSmall: '8px',
            borderRadiusMedium: '12px',
            borderRadiusLarge: '16px',
          },
        },
      },
    }),
    []
  );

  const handleBrickSubmit = async (param: { formData?: any }) => {
    if (!getAccessToken()) {
      onPaymentError('Tu sesión expiró. Iniciá sesión nuevamente para completar el pago.');
      return;
    }

    const brickFormData = param?.formData || param;
    const payloadBody =
      Array.isArray(items) && items.length > 0
        ? {
            items: items.map((i) => ({
              productId: i.productId,
              variantId: i.variantId || null,
              quantity: i.quantity,
            })),
          }
        : {
            productId,
            variantId: variantId || null,
            quantity,
          };

    try {
      const res = await authFetch(
        `${API_BASE}/payments/mp/process-brick`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            ...payloadBody,
            deliveryType: deliveryType === 'SHIPPING' ? 'DELIVERY' : 'PICKUP',
            addressId,
            idempotencyKey: idempotencyKeyRef.current,
            brickFormData,
          }),
        },
        { redirectOnAuthFailure: false }
      );

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        idempotencyKeyRef.current = buildIdempotencyKey(scopeKey);
        throw new Error(
          data.message ||
            data.mpStatusDetail ||
            data.details ||
            data.error ||
            'No se pudo procesar el pago.'
        );
      }

      onPaymentSuccess({
        status: data.status === 'pending' ? 'pending' : 'approved',
        transactionId: data.transaction?.id,
      });
    } catch (err: any) {
      onPaymentError(err?.message || 'Error al procesar el pago con Mercado Pago.');
      throw err;
    }
  };

  if (!MP_PUBLIC_KEY) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900 font-semibold">
        La clave pública de Mercado Pago no está configurada en este entorno. Podés continuar con
        Transferencia Bancaria.
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 md:p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 mb-4">
        <div>
          <h3 className="text-sm font-black text-slate-900">
            Pago Seguro con Tarjeta o Dinero en Cuenta
          </h3>
          <p className="text-[11px] text-slate-500">
            Monto total: ${formatARS(amount)}
            {totalUnits > 1 ? ` (${totalUnits} unidades)` : ''} · Procesado con Mercado Pago sin
            salir de Mission Vende
          </p>
        </div>
        <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-blue-50 text-[#1a237e] border border-blue-100 shrink-0">
          Split Activo
        </span>
      </div>

      {brickLoading && (
        <div className="py-8 text-center text-xs font-bold text-[#1a237e] animate-pulse">
          Cargando formulario seguro de Mercado Pago...
        </div>
      )}

      {sdkReady && (
        <div className={brickLoading ? 'opacity-0 h-0 overflow-hidden' : 'opacity-100'}>
          <Payment
            key={`${scopeKey}-${amount.toFixed(2)}`}
            initialization={initialization}
            customization={customization}
            onReady={() => setBrickLoading(false)}
            onSubmit={handleBrickSubmit}
            onError={(err: any) => {
              setBrickLoading(false);
              onPaymentError(
                err?.message || 'Ocurrió un error al inicializar el formulario de pago.'
              );
            }}
          />
        </div>
      )}
    </div>
  );
}