// app/checkout/[productId]/TransferQrView.tsx
"use client";

import { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { BindTransferData, CheckoutData, formatARS } from './types';

// Configuración bancaria oficial del Fideicomiso (Brief #056-C)
const ESCROW_CVU_FALLBACK = process.env.NEXT_PUBLIC_ESCROW_CVU || '3220001805008492035142';
const ESCROW_ALIAS_FALLBACK = process.env.NEXT_PUBLIC_ESCROW_ALIAS || 'MISSIONVENDE.ESCROW';
const ESCROW_CUIT = process.env.NEXT_PUBLIC_ESCROW_CUIT || '30-71849203-5';
const ESCROW_HOLDER = 'Fideicomiso Mission Vende — Moscatelli Technologies S.A.S.';
const ESCROW_ENTITY = 'BIND — Banco Industrial';
const RESERVATION_SECONDS = 15 * 60;

const formatTimer = (totalSeconds: number): string => {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

interface TransferQrViewProps {
  checkoutData: CheckoutData;
  bindResponse: BindTransferData;
  fallbackTotal: number;
  onChangePaymentMethod: () => void;
  onGoToDashboard: () => void;
}

export default function TransferQrView({
  checkoutData,
  bindResponse,
  fallbackTotal,
  onChangePaymentMethod,
  onGoToDashboard,
}: TransferQrViewProps) {
  const [copiedField, setCopiedField] = useState<'cbu' | 'alias' | null>(null);
  const [showManualTransfer, setShowManualTransfer] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(RESERVATION_SECONDS);

  // Temporizador regresivo en vivo (Task 56C.3)
  useEffect(() => {
    setSecondsLeft(RESERVATION_SECONDS);
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [bindResponse]);

  const handleCopy = async (text: string, field: 'cbu' | 'alias') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Silencioso si el navegador bloquea clipboard
    }
  };

  // Sanitización y unificación de datos bancarios (Tasks 56C.1 y 56C.2)
  const rawCvu = bindResponse.cbu ? String(bindResponse.cbu) : '';
  const isPlaceholderCvu = !rawCvu || /0{7,}/.test(rawCvu);
  const escrowCvu = isPlaceholderCvu ? ESCROW_CVU_FALLBACK : rawCvu;

  const rawAlias = bindResponse.alias ? String(bindResponse.alias) : '';
  const isLegacyAlias = !rawAlias || rawAlias.toUpperCase().includes('MOSSTALL');
  const escrowAlias = isLegacyAlias ? ESCROW_ALIAS_FALLBACK : rawAlias;

  const transferAmount = Number(bindResponse.amountToPay || fallbackTotal);
  const rawOrderId = String(bindResponse.transactionId || checkoutData.id || '000000');
  const shortOrderCode = `MV-${rawOrderId.replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase()}`;

  const qrPayload = JSON.stringify({
    v: 1,
    ref: shortOrderCode,
    amount: Number(transferAmount.toFixed(2)),
    currency: 'ARS',
    cvu: escrowCvu,
    alias: escrowAlias,
    cuit: ESCROW_CUIT,
    entity: 'BIND',
  });

  return (
    <div className="max-w-4xl mx-auto animate-in fade-in zoom-in-95">
      {/* Cabecera de Control (Task 56C.3) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
        <button
          type="button"
          onClick={onChangePaymentMethod}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#1a237e] transition-colors w-fit"
        >
          <span>←</span> Cambiar medio de pago
        </button>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-full px-3 py-1 max-w-[260px] sm:max-w-xs">
            <span className="font-black text-[#1a237e] shrink-0">Orden #{shortOrderCode}</span>
            <span className="text-slate-300">·</span>
            <span className="text-slate-600 font-medium truncate">{checkoutData.title}</span>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-bold border ${
              secondsLeft <= 120
                ? 'bg-red-50 border-red-200 text-[#d50000]'
                : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}
          >
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
            <span>Reserva activa: {formatTimer(secondsLeft)}</span>
          </div>
        </div>
      </div>

      {/* Tarjeta Principal 2 Columnas */}
      <div className="bg-white rounded-2xl p-5 md:p-6 border border-slate-200 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-7 items-center">
          {/* Columna Izquierda: QR Dinámico Protagonista (Task 56C.1) */}
          <div className="flex flex-col items-center text-center md:border-r md:border-slate-200 md:pr-6">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1a237e]/10 text-[#1a237e] text-[11px] font-black uppercase tracking-wider mb-2.5">
              🏦 Transferencia Bancaria
            </span>
            <h2 className="text-lg md:text-xl font-black text-slate-900 mb-1">
              Transferí desde tu banco o billetera
            </h2>
            <p className="text-slate-600 text-xs leading-relaxed mb-4 max-w-xs">
              Escaneá el QR con tu app bancaria o usá los datos de cuenta.
            </p>

            <div className="bg-white p-3.5 rounded-2xl border-2 border-slate-200 shadow-sm inline-flex items-center justify-center">
              <QRCodeSVG
                value={qrPayload}
                size={180}
                level="H"
                fgColor="#0f172a"
                bgColor="#ffffff"
                className="w-44 h-44"
              />
            </div>

            <p className="text-[11px] text-slate-500 font-medium mt-3">
              Compatible con MODO, Mercado Pago y Home Banking
            </p>
          </div>

          {/* Columna Derecha: Monto Limpio + Ficha Bancaria + Acordeón Manual + CTA (Tasks 56C.2 y 56C.3) */}
          <div className="space-y-3">
            {/* Monto Exacto (Sin botón copiar) */}
            <div className="bg-slate-50 rounded-xl px-4 py-3 border border-slate-200 flex items-center justify-between">
              <div>
                <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">
                  Monto exacto a transferir
                </p>
                <p className="text-2xl font-black text-[#1a237e] tracking-tight mt-0.5">
                  ${formatARS(transferAmount)}
                </p>
              </div>
              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                ARS
              </span>
            </div>

            {/* Ficha Bancaria Obligatoria */}
            <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 space-y-1.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-500 font-semibold shrink-0">Titular</span>
                <span className="text-slate-900 font-bold text-right leading-snug">
                  {ESCROW_HOLDER}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 pt-1.5">
                <span className="text-slate-500 font-semibold">CUIT</span>
                <span className="font-mono text-slate-900 font-bold">{ESCROW_CUIT}</span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 pt-1.5">
                <span className="text-slate-500 font-semibold">Entidad</span>
                <span className="text-slate-900 font-bold">{ESCROW_ENTITY}</span>
              </div>
            </div>

            {/* Acordeón Desplegable de Datos Manuales (Solo Copiar para CVU y Alias) */}
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <button
                type="button"
                onClick={() => setShowManualTransfer((prev) => !prev)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <span>¿Preferís transferir manualmente? Ver CVU / Alias</span>
                <span className="text-[#1a237e] text-xs ml-2">
                  {showManualTransfer ? '▲' : '▼'}
                </span>
              </button>

              {showManualTransfer && (
                <div className="px-3.5 pb-3 pt-1 space-y-2 border-t border-slate-100 bg-slate-50/70">
                  {/* CVU */}
                  <div className="flex items-center justify-between gap-2 bg-white rounded-lg px-3 py-2 border border-slate-200">
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">
                        CVU Fideicomiso
                      </p>
                      <p className="font-mono text-slate-900 text-xs font-bold tracking-wider truncate select-all">
                        {escrowCvu}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(escrowCvu, 'cbu')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors shrink-0 ${
                        copiedField === 'cbu'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-50 border border-slate-200 text-slate-700 hover:border-[#1a237e] hover:text-[#1a237e]'
                      }`}
                    >
                      {copiedField === 'cbu' ? 'Copiado ✓' : 'Copiar'}
                    </button>
                  </div>

                  {/* Alias */}
                  <div className="flex items-center justify-between gap-2 bg-white rounded-lg px-3 py-2 border border-slate-200">
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">
                        Alias
                      </p>
                      <p className="text-slate-900 font-bold text-xs truncate select-all">
                        {escrowAlias}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(escrowAlias, 'alias')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors shrink-0 ${
                        copiedField === 'alias'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-50 border border-slate-200 text-slate-700 hover:border-[#1a237e] hover:text-[#1a237e]'
                      }`}
                    >
                      {copiedField === 'alias' ? 'Copiado ✓' : 'Copiar'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* CTA Principal */}
            <button
              onClick={onGoToDashboard}
              className="w-full bg-[#1a237e] hover:bg-[#121858] text-white font-black py-3 rounded-xl text-sm shadow-md shadow-[#1a237e]/20 transition-all active:scale-[0.98]"
            >
              Ya transferí — Ir al seguimiento
            </button>
            <p className="text-[11px] text-slate-500 text-center">
              La operación se aprobará automáticamente al acreditarse los fondos.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}