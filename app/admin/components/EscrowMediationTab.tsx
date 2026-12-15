// app/admin/components/EscrowMediationTab.tsx
"use client";

import { useState } from 'react';
import Link from 'next/link';
import { API_BASE, EscrowOperation } from '../types';
import { authFetch } from '../../../lib/authSession';
import { useToast } from '../../../components/ui/ToastProvider';

type EscrowOperationWithDispatch = EscrowOperation & {
  shipment?: (NonNullable<EscrowOperation['shipment']> & {
    dispatchStatus?: 'NOT_APPLICABLE' | 'DISPATCH_PENDING' | 'DISPATCHED' | 'DISPATCH_FAILED';
    dispatchAttempts?: number;
    dispatchLastError?: string | null;
  }) | null;
};

type Props = {
  operations: EscrowOperationWithDispatch[];
  filter: 'ACTIVE' | 'DISPUTED' | 'PAID_HELD' | 'CLOSED';
  onFilterChange: (next: 'ACTIVE' | 'DISPUTED' | 'PAID_HELD' | 'CLOSED') => void;
  onRefresh: () => Promise<void>;
};

type CriticalModalState = {
  isOpen: boolean;
  type: 'ESCROW_RELEASE' | 'ESCROW_REFUND' | 'ASSISTED_DELIVERY' | null;
  targetId: string | null;
  title: string;
  subtitle: string;
};

export default function EscrowMediationTab({
  operations,
  filter,
  onFilterChange,
  onRefresh,
}: Props) {
  const { toast } = useToast();

  const [criticalModal, setCriticalModal] = useState<CriticalModalState>({
    isOpen: false,
    type: null,
    targetId: null,
    title: '',
    subtitle: '',
  });
  const [confirmWord, setConfirmWord] = useState('');
  const [operatorNote, setOperatorNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [retryingShipmentId, setRetryingShipmentId] = useState<string | null>(null);

  const formatDateTime = (iso: string) =>
    new Date(iso).toLocaleString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const openCriticalModal = (
    type: 'ESCROW_RELEASE' | 'ESCROW_REFUND' | 'ASSISTED_DELIVERY',
    targetId: string,
    title: string,
    subtitle: string
  ) => {
    setConfirmWord('');
    setOperatorNote('');
    setCriticalModal({ isOpen: true, type, targetId, title, subtitle });
  };

  const closeModal = () => {
    setCriticalModal({ isOpen: false, type: null, targetId: null, title: '', subtitle: '' });
  };

  const handleRetryNeoMandadosDispatch = async (shipmentId: string) => {
    setRetryingShipmentId(shipmentId);
    try {
      const res = await authFetch(
        `${API_BASE}/admin/shipments/${encodeURIComponent(shipmentId)}/retry-dispatch`,
        { method: 'POST' }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo reintentar el despacho logístico.');
      }
      toast.success(
        data.trackingNumber
          ? `Despacho confirmado. Tracking: ${data.trackingNumber}`
          : data.message || 'Despacho procesado correctamente.'
      );
      await onRefresh();
    } catch (err: any) {
      toast.error(err?.message || 'Error al reintentar el despacho a Neo Mandados.');
      await onRefresh();
    } finally {
      setRetryingShipmentId(null);
    }
  };

  const isAssistedDelivery = criticalModal.type === 'ASSISTED_DELIVERY';
  const isNoteValid = !isAssistedDelivery || operatorNote.trim().length >= 10;

  const executeCriticalOperation = async () => {
    if (!criticalModal.type || !criticalModal.targetId) return;
    if (confirmWord !== 'CONFIRMAR') return;
    if (!isNoteValid) {
      toast.warning(
        'Ingresá una nota justificativa de al menos 10 caracteres para el cierre asistido sin PIN.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const url = isAssistedDelivery
        ? `${API_BASE}/admin/shipments/${encodeURIComponent(criticalModal.targetId)}/confirm-delivery`
        : `${API_BASE}/admin/escrow/${encodeURIComponent(criticalModal.targetId)}/resolve`;

      const body = isAssistedDelivery
        ? {
            confirmOperatorAction: true,
            releaseEscrow: true,
            note: operatorNote.trim(),
          }
        : {
            action: criticalModal.type === 'ESCROW_RELEASE' ? 'FUNDS_RELEASED' : 'REFUNDED',
            confirmOperatorAction: true,
            note: operatorNote.trim() || undefined,
          };

      const res = await authFetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error ejecutando acción.');

      toast.success(data.message || 'Operación ejecutada correctamente.');
      closeModal();
      await onRefresh();
    } catch (err: any) {
      toast.error(err?.message || 'Error ejecutando la mediación fiduciaria.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-gray-200">
        <div className="flex flex-wrap gap-2">
          {(['ACTIVE', 'DISPUTED', 'PAID_HELD', 'CLOSED'] as const).map((st) => (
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
              {st === 'ACTIVE' && 'Activas y Disputas'}
              {st === 'DISPUTED' && 'Solo Disputas'}
              {st === 'PAID_HELD' && 'Retenidas (PAID_HELD)'}
              {st === 'CLOSED' && 'Cerradas'}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void onRefresh()}
          className="text-xs font-bold text-[#1a237e] hover:underline"
        >
          ↻ Actualizar listado
        </button>
      </div>

      {operations.length === 0 ? (
        <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center">
          <p className="text-4xl mb-2">🕊️</p>
          <p className="font-black text-gray-800">Sin órdenes en este filtro</p>
          <p className="text-sm text-gray-500">No hay operaciones pendientes de intervención.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {operations.map((tx) => {
            const isClosed = tx.state === 'FUNDS_RELEASED' || tx.state === 'REFUNDED';
            const dispatchStatus = tx.shipment?.dispatchStatus;
            const canRetryDispatch =
              Boolean(tx.shipment) &&
              !isClosed &&
              tx.shipment?.status !== 'DELIVERED' &&
              (dispatchStatus === 'DISPATCH_FAILED' ||
                (dispatchStatus === 'DISPATCH_PENDING' && !tx.shipment?.trackingNumber));

            return (
              <div
                key={tx.id}
                className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden"
              >
                <div className="px-6 py-4 bg-slate-50 border-b border-gray-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={`text-xs font-black px-3 py-1 rounded-full ${
                        tx.state === 'DISPUTED'
                          ? 'bg-red-100 text-[#d50000]'
                          : tx.state === 'PAID_HELD'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {tx.state}
                    </span>
                    <span className="font-mono text-xs text-gray-500">ID: {tx.id}</span>
                    <span className="text-xs font-bold text-gray-400">• {tx.paymentGateway}</span>
                  </div>
                  <p className="text-xs text-gray-500 font-bold">
                    Total: ${tx.grossAmount.toLocaleString('es-AR')} • Neto Vendedor:{' '}
                    <span className="text-emerald-700 font-black">
                      ${tx.sellerPayout.toLocaleString('es-AR')}
                    </span>
                  </p>
                </div>

                <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="space-y-3">
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-gray-100">
                      <p className="text-[10px] font-black text-gray-400 uppercase">Comprador</p>
                      <p className="font-bold text-gray-900">{tx.buyer.name || 'Usuario'}</p>
                      <p className="text-xs text-gray-500">{tx.buyer.email}</p>
                      {tx.buyer.phone && (
                        <p className="text-xs text-gray-500">Tel: {tx.buyer.phone}</p>
                      )}
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-gray-100">
                      <p className="text-[10px] font-black text-gray-400 uppercase">
                        Vendedor / Comercio
                      </p>
                      <p className="font-bold text-gray-900">
                        {tx.product?.store?.name || tx.seller.name || 'Comercio'}
                      </p>
                      <p className="text-xs text-gray-500">{tx.seller.email}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        Cuenta cobro:{' '}
                        <span className="font-mono font-bold">
                          {tx.product?.store?.cvu ||
                            tx.product?.store?.cbu ||
                            tx.product?.store?.alias ||
                            'Sin CVU/CBU'}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-gray-100">
                      <p className="text-[10px] font-black text-gray-400 uppercase">Publicación</p>
                      <p className="font-bold text-gray-900">
                        {tx.product?.title || 'Acuerdo Mercado Inverso'}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        Creada: {formatDateTime(tx.createdAt)}
                      </p>
                    </div>

                    {tx.shipment ? (
                      <div className="p-3.5 rounded-2xl bg-blue-50/60 border border-blue-100 space-y-2">
                        <div className="flex justify-between items-center gap-1 flex-wrap">
                          <p className="text-[10px] font-black text-[#1a237e] uppercase">
                            Logística Neo Mandados
                          </p>
                          <div className="flex items-center gap-1">
                            {dispatchStatus && (
                              <span
                                className={`text-[10px] font-black px-2 py-0.5 rounded border ${
                                  dispatchStatus === 'DISPATCHED'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : dispatchStatus === 'DISPATCH_FAILED'
                                      ? 'bg-red-50 text-[#d50000] border-red-200'
                                      : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}
                              >
                                {dispatchStatus}
                              </span>
                            )}
                            <span className="text-[10px] font-black px-2 py-0.5 rounded bg-white text-[#1a237e] border border-blue-200">
                              {tx.shipment.status}
                            </span>
                          </div>
                        </div>

                        <p className="text-xs text-gray-700">
                          Tracking:{' '}
                          <span className="font-mono font-bold">
                            {tx.shipment.trackingNumber || 'Pendiente de despacho'}
                          </span>
                          {typeof tx.shipment.dispatchAttempts === 'number' &&
                            tx.shipment.dispatchAttempts > 0 && (
                              <span className="text-[11px] text-gray-500">
                                {' '}
                                ({tx.shipment.dispatchAttempts} intento/s)
                              </span>
                            )}
                        </p>

                        {tx.shipment.dispatchLastError && (
                          <p className="text-[11px] font-semibold text-[#d50000] bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5">
                            ⚠️ {tx.shipment.dispatchLastError}
                          </p>
                        )}

                        <p className="text-xs text-gray-600">
                          Destino: {tx.shipment.destinationAddress.street}{' '}
                          {tx.shipment.destinationAddress.number || ''} (
                          {tx.shipment.destinationAddress.city})
                        </p>

                        {canRetryDispatch && (
                          <button
                            type="button"
                            onClick={() => void handleRetryNeoMandadosDispatch(tx.shipment!.id)}
                            disabled={retryingShipmentId === tx.shipment!.id}
                            className="w-full py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black transition-colors disabled:opacity-50"
                          >
                            {retryingShipmentId === tx.shipment!.id
                              ? 'Reintentando despacho...'
                              : '↻ Reintentar Despacho Neo Mandados'}
                          </button>
                        )}

                        {tx.shipment.status !== 'DELIVERED' && !isClosed && (
                          <button
                            type="button"
                            onClick={() =>
                              openCriticalModal(
                                'ASSISTED_DELIVERY',
                                tx.shipment!.id,
                                'Confirmación Logística Asistida (Sin PIN)',
                                'Caso excepcional: marcará el envío como DELIVERED y liberará los fondos al vendedor con nota obligatoria.'
                              )
                            }
                            className="w-full py-2 px-3 rounded-xl bg-[#1a237e] hover:bg-[#121858] text-white text-xs font-black transition-colors"
                          >
                            🚚 Confirmar Entrega Asistida + Liberar
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="p-3 rounded-2xl bg-slate-50 border border-dashed border-gray-200 text-xs text-gray-500">
                        Sin envío logístico asociado (retiro o servicio).
                      </div>
                    )}

                    <Link
                      href={`/chat/${tx.id}`}
                      target="_blank"
                      className="block text-center py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-gray-800 text-xs font-black transition-colors"
                    >
                      💬 Abrir Sala de Chat ({tx.chatRoom?.messages.length || 0} msgs recientes)
                    </Link>
                  </div>

                  <div>
                    <p className="text-xs font-black text-gray-700 uppercase mb-2">
                      Historial de Estados (Audit Trail)
                    </p>
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {tx.history.map((h) => (
                        <div
                          key={h.id}
                          className="p-2.5 rounded-xl bg-slate-50 border border-gray-100 text-xs"
                        >
                          <p className="font-bold text-gray-800">
                            {h.oldState || 'INICIO'} → {h.newState}
                          </p>
                          <p className="text-[11px] text-gray-500 break-all">
                            Actor: {h.actorId || 'SYSTEM'}
                          </p>
                          <p className="text-[10px] text-gray-400">
                            {formatDateTime(h.createdAt)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {!isClosed && (
                  <div className="px-6 py-4 bg-slate-50 border-t border-gray-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        openCriticalModal(
                          'ESCROW_REFUND',
                          tx.id,
                          'Reembolsar al Comprador (REFUNDED)',
                          `Se devolverán $${tx.grossAmount.toLocaleString('es-AR')} y se cerrará la custodia.`
                        )
                      }
                      className="py-3 px-4 rounded-xl border-2 border-red-200 bg-red-50 hover:bg-red-100 text-[#d50000] font-black text-xs uppercase tracking-wider transition-colors"
                    >
                      ↩️ Fallo Comprador — Reembolsar
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openCriticalModal(
                          'ESCROW_RELEASE',
                          tx.id,
                          'Liberar Fondos al Vendedor (FUNDS_RELEASED)',
                          `Se liberarán $${tx.sellerPayout.toLocaleString('es-AR')} netos al comercio.`
                        )
                      }
                      className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wider transition-colors shadow-sm"
                    >
                      💰 Fallo Vendedor — Liberar Fondos
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {criticalModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="bg-white border-2 border-red-200 rounded-3xl p-7 w-full max-w-lg shadow-2xl">
            <div className="flex items-center gap-3 mb-3">
              <span className="text-3xl">⚠️</span>
              <div>
                <h2 className="text-xl font-black text-gray-900">{criticalModal.title}</h2>
                <p className="text-xs font-bold text-[#d50000]">{criticalModal.subtitle}</p>
              </div>
            </div>

            <div className="bg-red-50 border border-red-100 rounded-2xl p-3.5 text-xs text-gray-700 mb-4">
              Esta operación ejecuta una transición atómica en el Fideicomiso y queda asentada de
              forma inmutable en <strong>TransactionHistory</strong> y <strong>AdminAuditLog</strong>.
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                  {isAssistedDelivery
                    ? 'Nota justificativa obligatoria (mínimo 10 caracteres) *'
                    : 'Observación de auditoría (opcional)'}
                </label>
                <input
                  type="text"
                  value={operatorNote}
                  onChange={(e) => setOperatorNote(e.target.value)}
                  placeholder={
                    isAssistedDelivery
                      ? 'Ej. Comprobante de entrega firmado verificado con comprador por WhatsApp'
                      : 'Ej. Comprobante verificado en chat / entrega confirmada por soporte'
                  }
                  className="w-full bg-slate-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#1a237e]"
                />
                {isAssistedDelivery && operatorNote.trim().length > 0 && !isNoteValid && (
                  <p className="text-[11px] font-bold text-[#d50000] mt-1">
                    Escribí al menos 10 caracteres detallando el motivo del cierre sin PIN.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-black text-gray-600 uppercase mb-1">
                  Escribí "CONFIRMAR" para habilitar la ejecución
                </label>
                <input
                  type="text"
                  value={confirmWord}
                  onChange={(e) => setConfirmWord(e.target.value)}
                  placeholder="CONFIRMAR"
                  className="w-full bg-slate-50 border-2 border-gray-300 focus:border-[#d50000] rounded-xl p-3 text-center font-black tracking-widest uppercase outline-none"
                  disabled={submitting}
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                type="button"
                onClick={closeModal}
                disabled={submitting}
                className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-bold text-sm hover:bg-gray-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void executeCriticalOperation()}
                disabled={confirmWord !== 'CONFIRMAR' || !isNoteValid || submitting}
                className={`flex-1 py-3 rounded-xl font-black text-sm text-white transition-colors ${
                  confirmWord === 'CONFIRMAR' && isNoteValid && !submitting
                    ? 'bg-[#d50000] hover:bg-red-700'
                    : 'bg-gray-300 cursor-not-allowed'
                }`}
              >
                {submitting ? 'Ejecutando...' : 'Ejecutar Acción'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}