// app/checkout/[productId]/CheckoutSpecialViews.tsx
"use client";

import Link from 'next/link';
import { formatProductPrice } from '../../../lib/currency';
import { CheckoutData } from './types';

export type ClassifiedRedirectInfo = {
  id: string;
  title: string;
  formattedPrice: string;
  sellerName: string;
  image?: string;
  whatsAppUrl: string | null;
};

const getSafeImageUrl = (raw?: string): string | null => {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (/^https?:\/\/.+/i.test(trimmed) || /^\/[^/]/.test(trimmed)) {
    return trimmed;
  }
  return null;
};

export function ClassifiedCheckoutView({ info }: { info: ClassifiedRedirectInfo }) {
  const safeImg = getSafeImageUrl(info.image);
  const safeWaUrl =
    info.whatsAppUrl && info.whatsAppUrl.startsWith('https://wa.me/') ? info.whatsAppUrl : null;

  return (
    <main className="min-h-[calc(100vh-56px)] bg-slate-50 text-slate-900 py-8 px-4 font-sans flex items-center justify-center">
      <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-8 max-w-lg w-full shadow-sm space-y-5">
        <div className="flex items-center gap-4 border-b border-slate-100 pb-4">
          {safeImg && (
            <img
              src={safeImg}
              alt={info.title}
              loading="lazy"
              decoding="async"
              className="h-16 w-16 rounded-2xl object-cover border border-slate-200 shrink-0"
            />
          )}
          <div className="min-w-0">
            <span className="inline-block text-[10px] font-black uppercase tracking-wider bg-indigo-50 text-[#1a237e] border border-indigo-200 px-2 py-0.5 rounded-md mb-1">
              Modo Clasificados · Contacto Directo
            </span>
            <h1 className="text-lg font-black text-slate-900 truncate">{info.title}</h1>
            <p className="text-xs text-slate-500 font-semibold">
              Publicado por: {info.sellerName}
            </p>
          </div>
        </div>

        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Valor de referencia
          </span>
          <span className="text-2xl font-black text-[#1a237e]">{info.formattedPrice}</span>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed bg-indigo-50/70 border border-indigo-100 rounded-2xl p-4 font-medium">
          Las publicaciones de vehículos, inmuebles y servicios a cotizar se acuerdan{' '}
          <strong>directamente con el vendedor</strong>, sin despacho por cadetería ni cobro con
          carrito tradicional.
        </p>

        <div className="space-y-2.5 pt-1">
          {safeWaUrl && (
            <a
              href={safeWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black py-3.5 px-4 rounded-xl text-sm shadow-md transition-colors flex items-center justify-center gap-2"
            >
              <span>💬</span>
              <span>Contactar por WhatsApp</span>
            </a>
          )}

          <Link
            href={`/product/${encodeURIComponent(info.id)}`}
            className="block w-full text-center py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-black text-slate-700 transition-colors"
          >
            ← Volver a la publicación
          </Link>
        </div>
      </div>
    </main>
  );
}

export function UsdCheckoutView({
  checkoutData,
  safeQuantity,
  localSubtotal,
  error,
  isProcessing,
  onStartUsdAgreement,
}: {
  checkoutData: CheckoutData;
  safeQuantity: number;
  localSubtotal: number;
  error: string | null;
  isProcessing: boolean;
  onStartUsdAgreement: () => void;
}) {
  const safeImg = getSafeImageUrl(checkoutData.image);

  return (
    <main className="min-h-[calc(100vh-56px)] bg-slate-50 text-slate-900 py-8 px-4 font-sans flex items-center justify-center">
      <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-8 max-w-lg w-full shadow-sm space-y-5">
        <div className="flex items-center gap-4 border-b border-slate-100 pb-4">
          {safeImg && (
            <img
              src={safeImg}
              alt={checkoutData.title}
              loading="lazy"
              decoding="async"
              className="h-16 w-16 rounded-2xl object-cover border border-slate-200 shrink-0"
            />
          )}
          <div className="min-w-0">
            <span className="inline-block text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-md mb-1">
              Publicación en Dólares (USD)
            </span>
            <h1 className="text-lg font-black text-slate-900 truncate">
              {safeQuantity > 1 ? `${safeQuantity}x ${checkoutData.title}` : checkoutData.title}
            </h1>
            <p className="text-xs text-slate-500 font-semibold">
              Vendedor: {checkoutData.sellerName}
            </p>
          </div>
        </div>

        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            {safeQuantity > 1 ? `Total (${safeQuantity} u.)` : 'Precio publicado'}
          </span>
          <span className="text-2xl font-black text-[#1a237e]">
            {formatProductPrice(localSubtotal, 'USD')}
          </span>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900 font-medium leading-relaxed">
          Como Mercado Pago Argentina procesa cobros únicamente en pesos (ARS), esta operación en{' '}
          <strong>dólares (U$S)</strong> se coordina por{' '}
          <strong>acuerdo directo con el vendedor</strong> para evitar desfases cambiarios.
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-[#d50000] text-xs font-bold text-center">
            {error}
          </div>
        )}

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={onStartUsdAgreement}
            disabled={isProcessing}
            className="w-full bg-[#1a237e] hover:bg-[#121858] disabled:opacity-50 text-white font-black py-3.5 rounded-xl text-sm shadow-md transition-colors"
          >
            {isProcessing
              ? 'Abriendo canal de acuerdo...'
              : '🤝 Acordar pago / Contactar al vendedor'}
          </button>

          <Link
            href={`/product/${encodeURIComponent(checkoutData.id)}`}
            className="block w-full text-center py-2.5 text-xs font-bold text-slate-500 hover:text-[#1a237e] transition-colors"
          >
            ← Volver a la publicación
          </Link>
        </div>
      </div>
    </main>
  );
}

export function BrickSuccessView({
  status,
  onContinue,
}: {
  status: 'approved' | 'pending';
  onContinue: () => void;
}) {
  return (
    <main className="min-h-[calc(100vh-56px)] bg-slate-50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-3xl p-8 max-w-md w-full text-center shadow-sm space-y-4">
        <div className="text-5xl">{status === 'approved' ? '✅' : '⏳'}</div>
        <h1 className="text-2xl font-black text-slate-900">
          {status === 'approved'
            ? '¡Pago acreditado con éxito!'
            : 'Pago en proceso de validación'}
        </h1>
        <p className="text-sm text-slate-600">
          {status === 'approved'
            ? 'Tu compra ya está protegida por el Fideicomiso Mission Vende y notificamos al comercio.'
            : 'Mercado Pago está validando el pago. Te avisaremos apenas se acredite.'}
        </p>
        <button
          type="button"
          onClick={onContinue}
          className="w-full bg-[#1a237e] hover:bg-[#121858] text-white font-black py-3 rounded-xl text-sm transition-colors"
        >
          Ir al seguimiento de mi compra
        </button>
      </div>
    </main>
  );
}