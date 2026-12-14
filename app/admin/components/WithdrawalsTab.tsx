// src/app/admin/components/WithdrawalsTab.tsx
"use client";

import { useState } from 'react';
import { API_BASE } from '../types';
import { authFetch } from '@/lib/authSession';
import { useToast } from '@/components/ui/ToastProvider';

export type WithdrawalRequestItem = {
  id: string;
  trackingCode: string;
  orderReference: string;
  email: string;
  reason: string | null;
  status: 'PENDING' | 'IN_REVIEW' | 'RESOLVED' | 'REJECTED';
  adminNotes: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
};

type Props = {
  items: WithdrawalRequestItem[];
  filter: 'OPEN' | 'CLOSED' | 'ALL';
  onFilterChange: (next: 'OPEN' | 'CLOSED' | 'ALL') => void;
  onRefresh: () => Promise<void>;
};

export default function WithdrawalsTab({ items, filter, onFilterChange, onRefresh }: Props) {
  const { toast } = useToast();
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [notesById, setNotesById] = useState<Record<string, string>>({});

  const handleUpdateStatus = async (
    id: string,
    status: 'IN_REVIEW' | 'RESOLVED' | 'REJECTED'
  ) => {
    setUpdatingId(id);
    try {
      const res = await authFetch(`${API_BASE}/admin/withdrawals/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          adminNotes: notesById[id]?.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo actualizar la solicitud.');
      }
      toast.success('Solicitud de arrepentimiento actualizada.');
      await onRefresh();
    } catch (err: any) {
      toast.error(err?.message || 'Error al actualizar solicitud.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-gray-200">
        <div className="flex gap-2">
          {(['OPEN', 'CLOSED', 'ALL'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => onFilterChange(st)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-colors ${
                filter === st
                  ? 'bg-[#d50000] text-white'
                  : 'bg-slate-100 text-gray-600 hover:bg-slate-200'
              }`}
            >
              {st === 'OPEN' && 'Alertas Prioritarias (Abiertas)'}
              {st === 'CLOSED' && 'Resueltas / Cerradas'}
              {st === 'ALL' && 'Todas'}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void onRefresh()}
          className="text-xs font-bold text-[#1a237e] hover:underline"
        >
          ↻ Actualizar solicitudes
        </button>
      </div>

      {items.length === 0 ? (
        <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center">
          <p className="text-4xl mb-2">🛡️</p>
          <p className="font-black text-gray-800">Sin solicitudes en esta vista</p>
          <p className="text-sm text-gray-500">
            No hay trámites pendientes del Botón de Arrepentimiento.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const isBusy = updatingId === item.id;
            return (
              <div
                key={item.id}
                className="bg-white rounded-3xl border border-gray-200 p-5 md:p-6 shadow-sm space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="font-mono text-xs font-black bg-red-50 text-[#d50000] border border-red-200 px-2.5 py-1 rounded-lg">
                      {item.trackingCode}
                    </span>
                    <span className="text-sm font-black text-slate-900">
                      Orden: {item.orderReference}
                    </span>
                  </div>
                  <span
                    className={`text-[11px] font-black px-2.5 py-1 rounded-full ${
                      item.status === 'PENDING'
                        ? 'bg-red-100 text-[#d50000]'
                        : item.status === 'IN_REVIEW'
                          ? 'bg-amber-100 text-amber-800'
                          : item.status === 'RESOLVED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>

                <div className="text-xs text-slate-600 space-y-1">
                  <p>
                    <strong>Correo solicitante:</strong> {item.email} •{' '}
                    <span>{new Date(item.createdAt).toLocaleString('es-AR')}</span>
                  </p>
                  {item.reason && (
                    <p className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-700">
                      {item.reason}
                    </p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-slate-100">
                  <input
                    type="text"
                    value={notesById[item.id] ?? item.adminNotes ?? ''}
                    onChange={(e) =>
                      setNotesById((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder="Nota interna de seguimiento o referencia de reembolso..."
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:border-[#1a237e]"
                  />

                  <div className="flex gap-2 shrink-0">
                    {item.status === 'PENDING' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleUpdateStatus(item.id, 'IN_REVIEW')}
                        className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 font-black text-xs"
                      >
                        Tomar caso
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleUpdateStatus(item.id, 'RESOLVED')}
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs"
                    >
                      ✓ Marcar Resuelto
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleUpdateStatus(item.id, 'REJECTED')}
                      className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                    >
                      Rechazar
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}