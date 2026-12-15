// app/dashboard/components/PosDigitalModal.tsx
"use client";

import { useEffect, useState } from 'react';

const MAX_POS_AMOUNT_ARS = 50_000_000;

interface PosDigitalModalProps {
  isOpen: boolean;
  step: 'INPUT' | 'QR';
  amount: string;
  paymentUrl: string | null;
  onAmountChange: (value: string) => void;
  onClose: () => void;
  onGeneratePayment: () => void;
}

export default function PosDigitalModal({
  isOpen,
  step,
  amount,
  paymentUrl,
  onAmountChange,
  onClose,
  onGeneratePayment,
}: PosDigitalModalProps) {
  const [posValidationError, setPosValidationError] = useState<string | null>(null);
  const [isGeneratingPos, setIsGeneratingPos] = useState(false);
  const [qrLoadFailed, setQrLoadFailed] = useState(false);
  const [copiedPosLink, setCopiedPosLink] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setPosValidationError(null);
      setIsGeneratingPos(false);
      setQrLoadFailed(false);
      setCopiedPosLink(false);
    } else if (step === 'QR') {
      setIsGeneratingPos(false);
    }
  }, [isOpen, step]);

  if (!isOpen) return null;

  const safePosUrl =
    paymentUrl && /^https:\/\/.+/i.test(paymentUrl.trim()) ? paymentUrl.trim() : null;

  const handlePosGenerateClick = () => {
    if (isGeneratingPos) return;
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setPosValidationError('Ingresá un monto válido mayor a $0.');
      return;
    }
    if (numeric > MAX_POS_AMOUNT_ARS) {
      setPosValidationError(
        `El monto máximo por cobro presencial es $${MAX_POS_AMOUNT_ARS.toLocaleString('es-AR')}.`
      );
      return;
    }

    setPosValidationError(null);
    setQrLoadFailed(false);
    setIsGeneratingPos(true);
    onGeneratePayment();
    setTimeout(() => setIsGeneratingPos(false), 3000);
  };

  const handleCopyPosLink = async () => {
    if (!safePosUrl || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(safePosUrl);
      setCopiedPosLink(true);
      setTimeout(() => setCopiedPosLink(false), 2500);
    } catch {
      // Ignorar si el navegador bloquea portapapeles
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="bg-white border border-gray-100 p-8 rounded-[2rem] w-full max-w-md shadow-2xl relative animate-in fade-in zoom-in duration-200">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 text-gray-400 hover:text-[#d50000] font-black text-xl"
        >
          ×
        </button>
        <div className="text-center mb-6">
          <h2 className="text-2xl font-black text-gray-900 mb-1">POS Digital 💲</h2>
          <p className="text-sm font-medium text-gray-500">
            Cobro presencial protegido con Mercado Pago
          </p>
        </div>
        {step === 'INPUT' ? (
          <div className="space-y-4">
            <div>
              <label className="block text-xs text-gray-500 mb-2 font-bold uppercase tracking-wider">
                MONTO A COBRAR (ARS $)
              </label>
              <input
                type="number"
                min="1"
                max={MAX_POS_AMOUNT_ARS}
                step="0.01"
                className="w-full bg-slate-50 border border-gray-200 rounded-xl p-4 text-[#1a237e] text-2xl font-black focus:ring-2 focus:ring-[#1a237e] outline-none text-center shadow-inner"
                value={amount}
                onChange={(e) => {
                  onAmountChange(e.target.value);
                  if (posValidationError) setPosValidationError(null);
                }}
                placeholder="0.00"
              />
              {posValidationError && (
                <p className="text-xs font-bold text-[#d50000] mt-2 text-center">
                  {posValidationError}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={handlePosGenerateClick}
              disabled={isGeneratingPos}
              className="w-full py-4 rounded-xl bg-[#1a237e] hover:bg-[#121858] disabled:opacity-50 text-white font-black shadow-lg mt-2 text-lg transition-transform hover:-translate-y-0.5"
            >
              {isGeneratingPos ? 'Generando cobro...' : 'Generar QR de Pago ➜'}
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center animate-in slide-in-from-right duration-300 w-full">
            {Number(amount) > 0 && (
              <p className="text-lg font-black text-[#1a237e] mb-3">
                Total: ${Number(amount).toLocaleString('es-AR')}
              </p>
            )}

            {safePosUrl && !qrLoadFailed ? (
              <div className="bg-white p-4 rounded-2xl mb-5 shadow-md border border-gray-100">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
                    safePosUrl
                  )}`}
                  alt="QR de Pago"
                  loading="lazy"
                  decoding="async"
                  onError={() => setQrLoadFailed(true)}
                  className="w-52 h-52"
                />
              </div>
            ) : (
              <div className="w-full p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-semibold text-center mb-4">
                No pudimos renderizar el código QR visual, pero el enlace de pago está listo para
                compartir o abrir abajo.
              </div>
            )}

            {safePosUrl && (
              <div className="w-full space-y-2.5">
                <a
                  href={safePosUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 rounded-xl bg-[#1a237e] hover:bg-[#121858] text-white font-black shadow-lg text-center block transition-transform hover:-translate-y-0.5"
                >
                  🔗 Abrir Link de Pago
                </a>
                <button
                  type="button"
                  onClick={() => void handleCopyPosLink()}
                  className="w-full py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs transition-colors"
                >
                  {copiedPosLink ? '✓ Enlace copiado al portapapeles' : '📋 Copiar enlace de cobro'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}