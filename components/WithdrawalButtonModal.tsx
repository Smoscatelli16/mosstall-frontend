// src/components/WithdrawalButtonModal.tsx
"use client";

import { useState } from 'react';
import { API_BASE } from '@/lib/authSession';

export default function WithdrawalButtonModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [orderReference, setOrderReference] = useState('');
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trackingCode, setTrackingCode] = useState<string | null>(null);

  const resetForm = () => {
    setOrderReference('');
    setEmail('');
    setReason('');
    setError(null);
    setTrackingCode(null);
  };

  const handleClose = () => {
    setIsOpen(false);
    resetForm();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch(`${API_BASE}/legal/arrepentimiento`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderReference: orderReference.trim(),
          email: email.trim(),
          reason: reason.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo registrar la solicitud.');
      }

      setTrackingCode(data.trackingCode);
    } catch (err: any) {
      setError(err?.message || 'Error de conexión al enviar la solicitud.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border-2 border-[#d50000]/30 bg-[#d50000]/5 hover:bg-[#d50000] text-[#d50000] hover:text-white font-black text-xs uppercase tracking-wider transition-colors"
      >
        <span>↩️</span>
        <span>Botón de Arrepentimiento</span>
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="arrepentimiento-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-7 w-full max-w-md shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#d50000] bg-red-50 px-2.5 py-0.5 rounded-full">
                  Resolución 424/2020 • Defensa del Consumidor
                </span>
                <h2
                  id="arrepentimiento-title"
                  className="text-xl font-black text-slate-900 mt-1.5"
                >
                  Botón de Arrepentimiento
                </h2>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Cerrar ventana"
                className="text-slate-400 hover:text-slate-700 font-black text-lg leading-none"
              >
                ✕
              </button>
            </div>

            {trackingCode ? (
              <div className="space-y-4">
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-2">
                  <p className="text-sm font-black text-emerald-900">
                    ✅ Solicitud registrada con éxito
                  </p>
                  <p className="text-xs text-emerald-800 leading-relaxed">
                    Conservá este código de trámite como constancia legal. Nuestro equipo de
                    cumplimiento revisará tu orden dentro de las próximas 24 horas hábiles.
                  </p>
                  <div className="bg-white border border-emerald-300 rounded-xl p-3 text-center">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">
                      Código de Trámite
                    </span>
                    <span className="font-mono text-base font-black text-[#1a237e] select-all">
                      {trackingCode}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full py-3 rounded-xl bg-[#1a237e] hover:bg-[#121858] text-white font-black text-sm"
                >
                  Cerrar
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3.5">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Tenés derecho a revocar tu compra dentro de los <strong>10 días corridos</strong>{' '}
                  desde la compra o recepción del bien, sin necesidad de justificación ni penalidad.
                </p>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Número o código de orden *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={4}
                    maxLength={80}
                    value={orderReference}
                    onChange={(e) => setOrderReference(e.target.value)}
                    placeholder="Ej. #A1B2C3 o ID de transacción"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#1a237e]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Correo electrónico de compra *
                  </label>
                  <input
                    type="email"
                    required
                    maxLength={254}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tu@correo.com"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#1a237e]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Observación opcional
                  </label>
                  <textarea
                    maxLength={1000}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Detalle breve si deseás agregar información..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm outline-none focus:border-[#1a237e] h-20 resize-none"
                  />
                </div>

                {error && (
                  <p className="text-xs font-bold text-[#d50000] bg-red-50 border border-red-200 rounded-xl p-2.5">
                    {error}
                  </p>
                )}

                <div className="flex gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={submitting}
                    className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold text-sm hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 py-2.5 rounded-xl bg-[#d50000] hover:bg-red-700 text-white font-black text-sm disabled:opacity-50"
                  >
                    {submitting ? 'Registrando...' : 'Solicitar Revocación'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}