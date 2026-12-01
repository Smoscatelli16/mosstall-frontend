// app/dashboard/components/StoresTab.tsx
"use client";

import Link from 'next/link';
import StoreAvatar from '../../../components/StoreAvatar';

interface DashboardStoreItem {
  id: string;
  name: string;
  type: 'PRODUCT_STORE' | 'SERVICE_PROFESSIONAL' | 'DIGITAL_CREATOR' | string;
  logoUrl?: string | null;
  maskedCbuOrCvu?: string | null;
  cbu?: string | null;
  cvu?: string | null;
  alias?: string | null;
  isMpConnected?: boolean;
  mpCollectorId?: string | null;
  createdAt: string;
}

interface StoresTabProps {
  stores: DashboardStoreItem[];
  linkingStoreId: string | null;
  onLinkMercadoPago: (storeId: string) => void;
}

export default function StoresTab({
  stores,
  linkingStoreId,
  onLinkMercadoPago,
}: StoresTabProps) {
  return (
    <div className="p-6 md:p-8">
      <div className="flex justify-between items-center mb-6 gap-3 flex-wrap">
        <h2 className="text-xl font-black text-gray-900">Perfiles Comerciales</h2>
        <Link
          href="/publicar"
          className="text-sm font-bold text-[#1a237e] bg-blue-50 px-4 py-2 rounded-xl hover:bg-blue-100 transition-colors shadow-sm"
        >
          + Crear Nuevo Perfil
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {stores.map((store) => {
          const isMpLinked = Boolean(store.isMpConnected || store.mpCollectorId);
          return (
            <div
              key={store.id}
              className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group"
            >
              <div
                className={`absolute top-0 left-0 w-full h-1.5 ${
                  store.type === 'PRODUCT_STORE'
                    ? 'bg-[#1a237e]'
                    : store.type === 'SERVICE_PROFESSIONAL'
                      ? 'bg-slate-800'
                      : 'bg-purple-600'
                }`}
              />

              <div className="flex justify-between items-start gap-3 mb-5 pt-2">
                <div className="flex items-center gap-3 min-w-0">
                  <StoreAvatar
                    logoUrl={store.logoUrl}
                    name={store.name}
                    size="md"
                    shape="rounded"
                  />
                  <div className="min-w-0">
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1 block">
                      {store.type === 'PRODUCT_STORE' && '🛍️ Tienda de Productos'}
                      {store.type === 'SERVICE_PROFESSIONAL' && '🛠️ Servicios Profesionales'}
                      {store.type === 'DIGITAL_CREATOR' && '💻 Creador Digital'}
                    </span>
                    <h3 className="text-xl font-black text-gray-900 tracking-tight truncate">
                      {store.name}
                    </h3>
                  </div>
                </div>
                <Link
                  href={`/tienda/${store.id}`}
                  className="text-[#1a237e] bg-blue-50 hover:bg-[#1a237e] hover:text-white h-10 w-10 flex items-center justify-center rounded-full transition-colors shadow-sm shrink-0"
                  title="Ver Tienda pública"
                >
                  👁️
                </Link>
              </div>

              <div className="bg-slate-50 rounded-xl p-4 mb-3 border border-gray-100 flex flex-col gap-1">
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">
                  Datos de Cobro Recaudación
                </p>
                <div className="flex items-center gap-2">
                  <span className="text-lg">🏦</span>
                  <p className="font-bold text-sm text-gray-800">
                    {store.maskedCbuOrCvu ? (
                      `CBU/CVU: ${store.maskedCbuOrCvu}`
                    ) : store.cbu ? (
                      `CBU/CVU: ${store.cbu}`
                    ) : store.cvu ? (
                      `CVU: ${store.cvu}`
                    ) : store.alias ? (
                      `Alias: ${store.alias}`
                    ) : (
                      <span className="text-[#d50000]">⚠️ Sin configurar (Requerido)</span>
                    )}
                  </p>
                </div>
              </div>

              <div className="bg-slate-50 rounded-xl p-4 mb-4 border border-gray-100 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">
                    Cobro con Tarjeta / Mercado Pago
                  </p>
                  <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                      isMpLinked
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {isMpLinked ? 'Vinculada ✓' : 'Pendiente'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onLinkMercadoPago(store.id)}
                  disabled={linkingStoreId === store.id}
                  className={`w-full py-2.5 px-3 rounded-xl text-xs font-black transition-colors ${
                    isMpLinked
                      ? 'bg-white border border-slate-200 text-slate-700 hover:border-[#1a237e] hover:text-[#1a237e]'
                      : 'bg-[#1a237e] hover:bg-[#121858] text-white shadow-sm'
                  }`}
                >
                  {linkingStoreId === store.id
                    ? 'Redirigiendo a Mercado Pago...'
                    : isMpLinked
                      ? '↻ Re-vincular cuenta de Mercado Pago'
                      : '🔗 Vincular cuenta de Mercado Pago para cobros'}
                </button>
              </div>

              <div className="flex justify-between items-center text-xs font-bold text-gray-400 border-t border-gray-50 pt-3">
                <span>Creada el: {new Date(store.createdAt).toLocaleDateString()}</span>
                <span className="text-green-600 bg-green-50 px-2 py-1 rounded-md">
                  Perfil Activo
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}