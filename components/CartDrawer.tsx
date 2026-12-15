// components/CartDrawer.tsx
"use client";

import Link from 'next/link';
import { useCart } from '../providers/CartProvider';
import { formatProductPrice } from '../lib/currency';

export default function CartDrawer() {
  const {
    items,
    storeName,
    totalUnits,
    subtotal,
    isDrawerOpen,
    setDrawerOpen,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  if (!isDrawerOpen) return null;

  return (
    <div className="fixed inset-0 z-1100 flex justify-end bg-black/50 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
        <header className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black text-slate-900">Tu Carrito ({totalUnits})</h2>
            {storeName && (
              <p className="text-xs font-semibold text-[#1a237e]">
                🏪 Tienda: {storeName} · 1 solo envío
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Cerrar carrito"
            className="text-slate-400 hover:text-[#d50000] font-black text-2xl leading-none px-2"
          >
            ×
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {items.length === 0 ? (
            <div className="text-center py-14 space-y-2">
              <span className="text-4xl block">🛒</span>
              <p className="font-black text-slate-800">Tu carrito está vacío</p>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                Podés sumar varios productos de una misma tienda y pagar un solo envío de Neo
                Mandados.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={`${item.productId}::${item.variantId || ''}`}
                className="flex gap-3 p-3 rounded-2xl border border-slate-200 bg-slate-50/70"
              >
                <div className="w-16 h-16 rounded-xl bg-white border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.title}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-xl opacity-30">📦</span>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-xs font-black text-slate-900 line-clamp-2">{item.title}</p>
                  {item.variantLabel && (
                    <span className="inline-block mt-1 text-[10px] font-black uppercase bg-indigo-50 text-[#1a237e] border border-indigo-200 px-2 py-0.5 rounded-md">
                      {item.variantLabel}
                    </span>
                  )}
                  <p className="text-sm font-black text-[#1a237e] mt-1">
                    {formatProductPrice(item.unitPrice * item.quantity, 'ARS')}
                  </p>

                  <div className="flex items-center justify-between mt-2">
                    <div className="inline-flex items-center bg-white border border-slate-200 rounded-lg overflow-hidden">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.productId, item.variantId, item.quantity - 1)}
                        className="w-7 h-7 font-black text-[#1a237e] hover:bg-indigo-50"
                      >
                        −
                      </button>
                      <span className="w-7 text-center text-xs font-black">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.productId, item.variantId, item.quantity + 1)}
                        disabled={item.quantity >= Math.min(item.maxStock, 20)}
                        className="w-7 h-7 font-black text-[#1a237e] hover:bg-indigo-50 disabled:opacity-35"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.productId, item.variantId)}
                      className="text-[11px] font-bold text-[#d50000] hover:underline"
                    >
                      Quitar
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <footer className="p-5 border-t border-slate-200 bg-white space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-bold text-slate-600">Subtotal productos</span>
              <span className="text-lg font-black text-slate-900">
                {formatProductPrice(subtotal, 'ARS')}
              </span>
            </div>
            <p className="text-[11px] text-emerald-700 font-semibold">
              🛡️ Todos los artículos viajan en un único pedido protegido por Fideicomiso.
            </p>
            <Link
              href="/checkout/carrito"
              onClick={() => setDrawerOpen(false)}
              className="w-full block text-center py-3.5 rounded-xl bg-[#1a237e] hover:bg-[#121858] text-white font-black text-sm shadow-md transition-colors"
            >
              Continuar al Checkout Único →
            </Link>
            <button
              type="button"
              onClick={clearCart}
              className="w-full text-center text-xs font-bold text-slate-400 hover:text-[#d50000] py-1"
            >
              Vaciar carrito
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}