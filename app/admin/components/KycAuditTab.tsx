// app/admin/components/KycAuditTab.tsx
"use client";

import { useState } from 'react';
import { API_BASE, KycStoreItem } from '../types';
import { authFetch } from '../../../lib/authSession';
import { useToast } from '../../../components/ui/ToastProvider';

type KycEvidencePayload = {
  hasDniFront?: boolean;
  hasDniBack?: boolean;
  hasSelfie?: boolean;
  fallbackReason?: string | null;
  submittedAt?: string | null;
};

type SignedKycUrls = {
  dniFrontUrl: string | null;
  dniBackUrl: string | null;
  selfieUrl: string | null;
  expiresAt: string;
};

type KycStoreWithEvidence = KycStoreItem & {
  kycEvidence?: KycEvidencePayload;
};

type Props = {
  stores: KycStoreWithEvidence[];
  filter: 'PENDING' | 'VERIFIED' | 'ALL';
  onFilterChange: (next: 'PENDING' | 'VERIFIED' | 'ALL') => void;
  onRefresh: () => Promise<void>;
};

const isSafeHttpUrl = (url?: string | null): url is string =>
  typeof url === 'string' && /^https?:\/\/.+/i.test(url.trim());

export default function KycAuditTab({ stores, filter, onFilterChange, onRefresh }: Props) {
  const { toast } = useToast();

  const [signedUrlsByStore, setSignedUrlsByStore] = useState<Record<string, SignedKycUrls>>({});
  const [loadingStoreId, setLoadingStoreId] = useState<string | null>(null);

  const [modal, setModal] = useState<{
    isOpen: boolean;
    store: KycStoreWithEvidence | null;
    decision: 'APPROVE' | 'REJECT';
    reason: string;
  }>({ isOpen: false, store: null, decision: 'APPROVE', reason: '' });
  const [submitting, setSubmitting] = useState(false);

  const handleLoadSignedEvidence = async (storeId: string) => {
    setLoadingStoreId(storeId);
    try {
      const res = await authFetch(
        `${API_BASE}/admin/kyc/${encodeURIComponent(storeId)}/evidence-urls`
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo generar acceso temporal a los documentos.');
      }

      setSignedUrlsByStore((prev) => ({
        ...prev,
        [storeId]: {
          dniFrontUrl: isSafeHttpUrl(data.dniFrontUrl) ? data.dniFrontUrl : null,
          dniBackUrl: isSafeHttpUrl(data.dniBackUrl) ? data.dniBackUrl : null,
          selfieUrl: isSafeHttpUrl(data.selfieUrl) ? data.selfieUrl : null,
          expiresAt: data.expiresAt,
        },
      }));
      toast.info('Acceso temporal habilitado por 5 minutos (auditado).');
    } catch (err: any) {
      toast.error(err?.message || 'Error al cargar documentos privados KYC.');
    } finally {
      setLoadingStoreId(null);
    }
  };

  const submitKycReview = async () => {
    if (!modal.store) return;
    if (modal.decision === 'REJECT' && modal.reason.trim().length < 5) {
      toast.warning('Indicá un motivo de rechazo de al menos 5 caracteres.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authFetch(
        `${API_BASE}/admin/kyc/${encodeURIComponent(modal.store.id)}/review`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            decision: modal.decision,
            reason: modal.reason.trim() || undefined,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error ejecutando auditoría KYC.');

      toast.success(data.message || 'Auditoría KYC procesada correctamente.');
      setModal({ isOpen: false, store: null, decision: 'APPROVE', reason: '' });
      setSignedUrlsByStore((prev) => {
        const next = { ...prev };
        delete next[modal.store!.id];
        return next;
      });
      await onRefresh();
    } catch (err: any) {
      toast.error(err?.message || 'Error al procesar la revisión KYC.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-gray-200">
        <div className="flex gap-2">
          {(['PENDING', 'VERIFIED', 'ALL'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => onFilterChange(st)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-colors ${
                filter === st
                  ? 'bg-[#1a237e] text-white'
                  : 'bg-slate-100 text-gray-600 hover:bg-slate-200'
              }`}
            >
              {st === 'PENDING' && 'Pendientes de Validación'}
              {st === 'VERIFIED' && 'Verificados'}
              {st === 'ALL' && 'Todos'}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void onRefresh()}
          className="text-xs font-bold text-[#1a237e] hover:underline"
        >
          ↻ Actualizar cola
        </button>
      </div>

      {stores.length === 0 ? (
        <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center">
          <p className="text-4xl mb-2">✅</p>
          <p className="font-black text-gray-800">Sin comercios en esta cola</p>
          <p className="text-sm text-gray-500">No hay solicitudes pendientes de revisión.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {stores.map((store) => {
            const evidence = store.kycEvidence;
            const hasDocs = Boolean(
              evidence?.hasDniFront || evidence?.hasDniBack || evidence?.hasSelfie
            );
            const signedBundle = signedUrlsByStore[store.id];
            const isExpired =
              signedBundle && new Date(signedBundle.expiresAt).getTime() <= Date.now();
            const isLoadingThis = loadingStoreId === store.id;

            return (
              <div
                key={store.id}
                className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-gray-400">
                        {store.type}
                      </span>
                      <h3 className="text-lg font-black text-gray-900">{store.name}</h3>
                    </div>
                    <span
                      className={`text-[11px] font-black px-2.5 py-1 rounded-full ${
                        store.isMerchantVerified
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {store.isMerchantVerified ? 'VERIFICADO' : 'PENDIENTE'}
                    </span>
                  </div>

                  <div className="bg-slate-50 p-3.5 rounded-2xl border border-gray-100 text-xs space-y-1">
                    <p className="font-bold text-gray-800">
                      Titular: {store.owner.name || 'Sin nombre'} ({store.owner.email})
                    </p>
                    <p className="text-gray-600">
                      DNI/CUIT:{' '}
                      <span className="font-mono font-bold text-gray-900">
                        {store.owner.dni || 'No cargado'}
                      </span>{' '}
                      · Tel: {store.owner.phone || 'N/A'}
                    </p>
                    <p className="text-gray-600">
                      Email verificado: {store.owner.isEmailVerified ? 'Sí' : 'No'} • Términos v
                      {store.owner.termsVersion}: {store.owner.termsAccepted ? 'Aceptados' : 'No'}
                    </p>
                    <p className="text-gray-600">
                      Cobro:{' '}
                      {store.payoutSummary.cvuMasked ||
                        store.payoutSummary.cbuMasked ||
                        store.payoutSummary.alias ||
                        'Sin cuenta bancaria'}
                    </p>
                    {store.address && (
                      <p className="text-gray-600">
                        Domicilio: {store.address.street} {store.address.number || ''},{' '}
                        {store.address.city}
                      </p>
                    )}
                  </div>

                  {/* Evidencia Documental KYC Privada (URLs firmadas TTL 5 min - Task 65.3) */}
                  <div className="bg-indigo-50/50 p-3.5 rounded-2xl border border-indigo-100 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-[#1a237e] uppercase tracking-wider">
                        Documentación KYC Privada
                      </span>
                      {evidence?.submittedAt && (
                        <span className="text-[10px] font-semibold text-slate-500">
                          {new Date(evidence.submittedAt).toLocaleDateString('es-AR')}
                        </span>
                      )}
                    </div>

                    {evidence?.fallbackReason && (
                      <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                        ⚠️ {evidence.fallbackReason}
                      </p>
                    )}

                    {hasDocs ? (
                      signedBundle && !isExpired ? (
                        <div className="space-y-2">
                          <div className="grid grid-cols-3 gap-2">
                            {signedBundle.dniFrontUrl && (
                              <a
                                href={signedBundle.dniFrontUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="group block rounded-xl overflow-hidden border border-slate-200 bg-white"
                              >
                                <div className="aspect-video bg-slate-100 overflow-hidden">
                                  <img
                                    src={signedBundle.dniFrontUrl}
                                    alt="DNI Frente"
                                    loading="lazy"
                                    decoding="async"
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                  />
                                </div>
                                <span className="block text-[10px] font-bold text-center py-1 text-slate-700">
                                  DNI Frente ↗
                                </span>
                              </a>
                            )}

                            {signedBundle.dniBackUrl && (
                              <a
                                href={signedBundle.dniBackUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="group block rounded-xl overflow-hidden border border-slate-200 bg-white"
                              >
                                <div className="aspect-video bg-slate-100 overflow-hidden">
                                  <img
                                    src={signedBundle.dniBackUrl}
                                    alt="DNI Dorso"
                                    loading="lazy"
                                    decoding="async"
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                  />
                                </div>
                                <span className="block text-[10px] font-bold text-center py-1 text-slate-700">
                                  DNI Dorso ↗
                                </span>
                              </a>
                            )}

                            {signedBundle.selfieUrl && (
                              <a
                                href={signedBundle.selfieUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="group block rounded-xl overflow-hidden border border-slate-200 bg-white"
                              >
                                <div className="aspect-video bg-slate-100 overflow-hidden">
                                  <img
                                    src={signedBundle.selfieUrl}
                                    alt="Selfie Titular"
                                    loading="lazy"
                                    decoding="async"
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                  />
                                </div>
                                <span className="block text-[10px] font-bold text-center py-1 text-slate-700">
                                  Selfie ↗
                                </span>
                              </a>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-500 font-semibold">
                            🔒 Enlaces firmados activos hasta{' '}
                            {new Date(signedBundle.expiresAt).toLocaleTimeString('es-AR')}
                          </p>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleLoadSignedEvidence(store.id)}
                          disabled={isLoadingThis}
                          className="w-full py-2.5 px-3 rounded-xl bg-white hover:bg-indigo-50 border border-indigo-200 text-[#1a237e] font-black text-xs transition-colors disabled:opacity-50"
                        >
                          {isLoadingThis
                            ? 'Generando acceso firmado...'
                            : '🔐 Ver documentación KYC (Enlace temporal 5 min)'}
                        </button>
                      )
                    ) : (
                      <p className="text-[11px] text-slate-500 font-medium">
                        Sin capturas adjuntas en esta solicitud.
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex gap-3 pt-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() =>
                      setModal({ isOpen: true, store, decision: 'REJECT', reason: '' })
                    }
                    className="flex-1 py-2.5 px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-[#d50000] text-xs font-black transition-colors"
                  >
                    ✕ Rechazar / Observar
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setModal({ isOpen: true, store, decision: 'APPROVE', reason: '' })
                    }
                    className="flex-1 py-2.5 px-3 rounded-xl bg-[#1a237e] hover:bg-[#121858] text-white text-xs font-black transition-colors"
                  >
                    ✓ Aprobar Comercio
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modal.isOpen && modal.store && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="bg-white border border-gray-200 rounded-3xl p-7 w-full max-w-md shadow-2xl">
            <h2 className="text-xl font-black text-gray-900">
              {modal.decision === 'APPROVE'
                ? 'Aprobar Verificación Comercial'
                : 'Rechazar / Observar Verificación'}
            </h2>
            <p className="text-sm text-gray-600 mt-1">
              Comercio: <strong>{modal.store.name}</strong> (DNI:{' '}
              {modal.store.owner.dni || 'Sin DNI'})
            </p>

            <div className="mt-4">
              <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">
                {modal.decision === 'APPROVE'
                  ? 'Nota interna opcional'
                  : 'Motivo de rechazo (se enviará al titular por email)'}
              </label>
              <textarea
                value={modal.reason}
                onChange={(e) => setModal({ ...modal, reason: e.target.value })}
                placeholder={
                  modal.decision === 'APPROVE'
                    ? 'Documentación validada correctamente...'
                    : 'Ej. Foto del DNI borrosa o datos bancarios incompletos...'
                }
                className="w-full bg-slate-50 border border-gray-200 rounded-xl p-3 text-sm outline-none focus:border-[#1a237e] h-24 resize-none"
              />
            </div>

            <div className="flex gap-3 mt-6">
              <button
                type="button"
                onClick={() =>
                  setModal({ isOpen: false, store: null, decision: 'APPROVE', reason: '' })
                }
                disabled={submitting}
                className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-bold text-sm hover:bg-gray-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void submitKycReview()}
                disabled={submitting}
                className={`flex-1 py-3 rounded-xl text-white font-black text-sm ${
                  modal.decision === 'APPROVE'
                    ? 'bg-[#1a237e] hover:bg-[#121858]'
                    : 'bg-[#d50000] hover:bg-red-700'
                }`}
              >
                {submitting ? 'Procesando...' : 'Confirmar Dictamen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}