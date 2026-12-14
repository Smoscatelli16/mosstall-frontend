// app/dashboard/components/InventoryList.tsx
import React from 'react';
import Link from 'next/link';
import { CurrencyCode, formatProductPrice } from '../../../lib/currency';

type MyProduct = {
  id: string;
  title: string;
  price: number | string;
  currency?: CurrencyCode;
  stock: number;
  status: string;
  type: string;
  images: string[];
  createdAt: string;
  visibilityStatus?: 'PUBLIC' | 'HIDDEN_UNTIL_KYC';
  store?: {
    id?: string;
    name?: string;
    isMerchantVerified?: boolean;
  };
};

type InventoryListProps = {
  products: MyProduct[];
  processingId: string | null;
  actions: {
    onUpdateStock: (product: MyProduct) => void;
    onToggleStatus: (product: MyProduct) => void;
    onDelete: (id: string) => void;
  };
};

export default function InventoryList({ products, processingId, actions }: InventoryListProps) {
  const hasHiddenPreKycItems = products.some(
    (p) => p.visibilityStatus === 'HIDDEN_UNTIL_KYC' || p.store?.isMerchantVerified === false
  );

  const getProductStatusBadge = (prod: MyProduct) => {
    const isHiddenPreKyc =
      prod.visibilityStatus === 'HIDDEN_UNTIL_KYC' || prod.store?.isMerchantVerified === false;

    if (prod.status === 'PAUSADO') {
      return (
        <span className="px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest bg-yellow-100 text-yellow-700">
          ⏸️ Pausado
        </span>
      );
    }
    if (prod.status === 'SIN_STOCK' || (prod.type === 'PRODUCTO' && prod.stock === 0)) {
      return (
        <span className="px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest bg-red-100 text-red-700">
          ⚠️ Sin Stock
        </span>
      );
    }
    if (isHiddenPreKyc) {
      return (
        <span className="px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest bg-indigo-100 text-[#1a237e]">
          🔒 Listo • Oculto hasta aprobar tienda
        </span>
      );
    }
    return (
      <span className="px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest bg-green-100 text-green-700">
        🟢 Visible al público
      </span>
    );
  };

  if (products.length === 0) {
    return (
      <div className="text-center py-16 bg-slate-50 m-4 rounded-2xl border border-dashed border-gray-200">
        <p className="text-6xl mb-4">📦</p>
        <p className="text-gray-700 font-black">No tenés publicaciones cargadas todavía</p>
        <p className="text-xs text-gray-500 font-medium mt-1">
          Podés empezar a cargar tus artículos ahora mismo y dejar listo tu catálogo.
        </p>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-4">
      {hasHiddenPreKycItems && (
        <div className="bg-indigo-50/80 border border-indigo-200 rounded-2xl p-4 text-xs text-slate-700 flex items-start gap-2.5">
          <span className="text-base leading-none mt-0.5">🛡️</span>
          <p className="leading-relaxed font-medium">
            Las publicaciones marcadas como <strong>Oculto hasta aprobar tienda</strong> ya están
            guardadas en tu catálogo y se publicarán automáticamente en cuanto validemos tu tienda.
          </p>
        </div>
      )}

      {products.map((prod) => {
        const coverImage = prod.images && prod.images.length > 0 ? prod.images[0] : null;
        return (
          <div
            key={prod.id}
            className={`flex flex-col md:flex-row gap-4 p-5 rounded-2xl border items-center transition-colors ${
              prod.status === 'PAUSADO' || (prod.type === 'PRODUCTO' && prod.stock === 0)
                ? 'bg-red-50 border-red-100'
                : 'bg-slate-50 border-gray-100 hover:border-blue-200'
            }`}
          >
            <div className="h-14 w-14 bg-white rounded-xl shadow-sm border border-gray-100 flex items-center justify-center text-2xl shrink-0 overflow-hidden">
              {coverImage ? (
                <img
                  src={coverImage}
                  alt={prod.title}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              ) : prod.type === 'PRODUCTO' ? (
                '📦'
              ) : (
                '🛠️'
              )}
            </div>
            <div className="grow w-full">
              <div className="flex items-center gap-3 mb-1 flex-wrap">
                <h3 className="font-bold text-gray-900 text-lg">{prod.title}</h3>
                {getProductStatusBadge(prod)}
              </div>
              <div className="flex flex-wrap gap-4 text-sm text-gray-500 font-medium">
                <span>
                  Precio:{' '}
                  <strong className="text-black">
                    {formatProductPrice(Number(prod.price), prod.currency)}
                  </strong>
                </span>
                {prod.type === 'PRODUCTO' && (
                  <span className={prod.stock === 0 ? 'text-[#d50000] font-bold' : ''}>
                    Stock: {prod.stock} u.
                  </span>
                )}
                {prod.store?.name && (
                  <span className="text-xs text-slate-500">Tienda: {prod.store.name}</span>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2 mt-3 md:mt-0 shrink-0">
              <Link
                href={`/product/${prod.id}/edit`}
                className="px-4 py-2 rounded-xl bg-[#1a237e] hover:bg-[#121858] text-white text-xs font-bold shadow-sm transition-colors"
              >
                ✏️ Editar
              </Link>
              {prod.type === 'PRODUCTO' && (
                <button
                  type="button"
                  onClick={() => actions.onUpdateStock(prod)}
                  className="px-4 py-2 rounded-xl bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold border border-gray-200 shadow-sm"
                  disabled={processingId === prod.id}
                >
                  📦 Stock
                </button>
              )}
              <button
                type="button"
                onClick={() => actions.onToggleStatus(prod)}
                className="px-4 py-2 rounded-xl text-xs font-bold border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 shadow-sm"
                disabled={processingId === prod.id}
              >
                {prod.status === 'DISPONIBLE' ? '⏸️ Pausar' : '▶️ Activar'}
              </button>
              <button
                type="button"
                onClick={() => actions.onDelete(prod.id)}
                className="px-4 py-2 rounded-xl bg-red-50 text-[#d50000] border border-red-100 hover:bg-red-100 text-xs font-bold transition-colors"
                disabled={processingId === prod.id}
              >
                🗑️ Borrar
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}