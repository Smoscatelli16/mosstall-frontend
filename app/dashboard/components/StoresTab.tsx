// app/dashboard/components/StoresTab.tsx
"use client";

import Link from 'next/link';
import StoreAvatar from '../../../components/StoreAvatar';

interface DashboardStoreItem {
  id: string;
  name: string;
  type: 'PRODUCT_STORE' | 'SERVICE_PROFESSIONAL' | 'DIGITAL_CREATOR' | string;
  logoUrl?: string | null;
  isMerchantVerified?: boolean;
  kycStatus?: 'VERIFIED' | 'OBSERVED' | 'PENDING_REVIEW' | 'DRAFT_PREPARING';
  kycFallbackReason?: string | null;
  hasKycDocuments?: boolean;
  productsCount?: number;
  preKycMaxListings?: number;
  canInheritIdentityForNewStore?: boolean;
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
  const canInheritOnNewStore = stores.some((s) => s.canInheritIdentityForNewStore);

  return (
    <div className="p-6 md:p-8 space-y-6">
      <div className="flex justify-between items-center gap-3 flex-wrap">
        <div>
          <h2 className="text-xl font-black text-gray-900">Perfiles Comerciales</h2>
          <p className="text-xs text-gray-500 font-medium mt-0.5">
            Gestioná tus tiendas, medios de cobro y estado de validación comercial
          </p>
        </div>
        <Link
          href="/publicar?newStore=1"
          className="text-sm font-bold text-[#1a237e] bg-blue-50 px-4 py-2 rounded-xl hover:bg-blue-100 transition-colors shadow-sm"
        >
          + Crear Nuevo Perfil
        </Link>
      </div>

      {canInheritOnNewStore && (
        <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-emerald-900">
          <span className="text-base leading-none mt-0.5">🪪</span>
          <p className="leading-relaxed font-medium">
            <strong>Tu identidad personal ya está verificada:</strong> si abrís una tienda
            adicional, no necesitás volver a enviar tu DNI ni selfie; solo configurás el nombre y
            los medios de cobro propios de la nueva tienda.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {stores.map((store) => {
          const isMpLinked = Boolean(store.isMpConnected || store.mpCollectorId);
          const isVerified = Boolean(store.isMerchantVerified);
          const status =
            store.kycStatus ||
            (isVerified
              ? 'VERIFIED'
              : store.kycFallbackReason && store.hasKycDocuments
                ? 'OBSERVED'
                : store.hasKycDocuments
                  ? 'PENDING_REVIEW'
                  : 'DRAFT_PREPARING');
          const maxPreKyc = store.preKycMaxListings || 20;
          const currentCount = store.productsCount ?? 0;

          return (
            <div
              key={store.id}
              className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group flex flex-col justify-between"
            >
              <div>
                <div
                  className={`absolute top-0 left-0 w-full h-1.5 ${
                    store.type === 'PRODUCT_STORE'
                      ? 'bg-[#1a237e]'
                      : store.type === 'SERVICE_PROFESSIONAL'
                        ? 'bg-slate-800'
                        : 'bg-purple-600'
                  }`}
                />

                <div className="flex justify-between items-start gap-3 mb-4 pt-2">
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
                    title={
                      isVerified
                        ? 'Ver Tienda pública'
                        : 'Vista previa privada de tu tienda en preparación'
                    }
                  >
                    👁️
                  </Link>
                </div>

                {/* Bloque de comunicación clara de estado KYC (Task 65B.4) */}
                {status === 'VERIFIED' && (
                  <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-900 space-y-1">
                    <p className="font-black flex items-center gap-1.5">
                      <span>✓</span>
                      <span>Tienda verificada y visible al público</span>
                    </p>
                    <p className="text-emerald-800/90 font-medium leading-relaxed">
                      Tu tienda y sus publicaciones activas ya se muestran en el catálogo abierto de
                      Mission Vende sin límite de carga.
                    </p>
                  </div>
                )}

                {status === 'DRAFT_PREPARING' && (
                  <div className="mb-4 rounded-xl bg-indigo-50/80 border border-indigo-200 p-3.5 text-xs text-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-black text-[#1a237e]">
                        🛠️ En preparación • Pendiente de verificación
                      </p>
                      <span className="text-[10px] font-black bg-white text-[#1a237e] border border-indigo-200 px-2 py-0.5 rounded-full shrink-0">
                        {currentCount}/{maxPreKyc} cargados
                      </span>
                    </div>
                    <p className="text-slate-600 font-medium leading-relaxed">
                      Podés ir armando tu tienda y subiendo hasta {maxPreKyc} publicaciones ahora
                      mismo. Por seguridad de compradores y vendedores, tu tienda y productos
                      permanecerán ocultos al público hasta que completemos la validación de
                      identidad.
                    </p>
                  </div>
                )}

                {status === 'PENDING_REVIEW' && (
                  <div className="mb-4 rounded-xl bg-amber-50/90 border border-amber-200 p-3.5 text-xs text-amber-950 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-black text-amber-900">
                        ⏳ Documentación recibida • En revisión
                      </p>
                      <span className="text-[10px] font-black bg-white text-amber-900 border border-amber-200 px-2 py-0.5 rounded-full shrink-0">
                        {currentCount}/{maxPreKyc} cargados
                      </span>
                    </div>
                    <p className="text-amber-900/90 font-medium leading-relaxed">
                      Ya recibimos tu documentación y estamos validándola. Mientras tanto podés
                      seguir cargando o editando tus publicaciones ({currentCount} de {maxPreKyc});
                      se harán visibles al público apenas aprobemos la verificación.
                    </p>
                  </div>
                )}

                {status === 'OBSERVED' && (
                  <div className="mb-4 rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-950 space-y-1.5">
                    <p className="font-black text-[#d50000]">
                      ⚠️ Verificación observada • Requiere corregir un dato
                    </p>
                    {store.kycFallbackReason && (
                      <p className="bg-white/90 border border-red-200 rounded-lg px-2.5 py-1.5 font-semibold text-red-900">
                        Motivo: {store.kycFallbackReason}
                      </p>
                    )}
                    <p className="text-red-900/90 font-medium leading-relaxed">
                      Tus publicaciones siguen resguardadas de forma privada. Corregí lo indicado
                      para habilitar la visibilidad pública.
                    </p>
                  </div>
                )}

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
              </div>

              <div className="flex justify-between items-center text-xs font-bold text-gray-400 border-t border-gray-50 pt-3">
                <span>Creada el: {new Date(store.createdAt).toLocaleDateString('es-AR')}</span>
                <span
                  className={`px-2.5 py-1 rounded-md ${
                    isVerified
                      ? 'text-emerald-700 bg-emerald-50'
                      : 'text-[#1a237e] bg-indigo-50'
                  }`}
                >
                  {isVerified ? 'Visible al Público' : 'Oculta hasta Verificar'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}