// app/chat/[id]/components/ChatActionModals.tsx
"use client";

import React from 'react';

type Props = {
  showConfirmModal: boolean;
  requiresPin: boolean;
  deliveryPinInput: string;
  pinErrorText: string | null;
  actionLoading: boolean;
  onDeliveryPinChange: (val: string) => void;
  onConfirmDelivery: () => void;
  onCloseConfirmModal: () => void;

  showDisputeModal: boolean;
  disputeReason: string;
  onDisputeReasonChange: (val: string) => void;
  onOpenDispute: () => void;
  onCloseDisputeModal: () => void;

  showOfferModal: boolean;
  offerAmount: string;
  offerDescription: string;
  onOfferAmountChange: (val: string) => void;
  onOfferDescriptionChange: (val: string) => void;
  onGenerateOffer: () => void;
  onCloseOfferModal: () => void;
};

export default function ChatActionModals({
  showConfirmModal,
  requiresPin,
  deliveryPinInput,
  pinErrorText,
  actionLoading,
  onDeliveryPinChange,
  onConfirmDelivery,
  onCloseConfirmModal,
  showDisputeModal,
  disputeReason,
  onDisputeReasonChange,
  onOpenDispute,
  onCloseDisputeModal,
  showOfferModal,
  offerAmount,
  offerDescription,
  onOfferAmountChange,
  onOfferDescriptionChange,
  onGenerateOffer,
  onCloseOfferModal,
}: Props) {
  return (
    <>
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
          <div className="bg-white border border-gray-100 rounded-3xl p-8 max-w-md w-full shadow-2xl space-y-4">
            <h3 className="text-2xl font-black text-gray-900">
              {requiresPin ? '🔐 Validar PIN de Entrega' : '✅ Confirmar Recepción'}
            </h3>
            <p className="text-gray-600 text-sm leading-relaxed">
              {requiresPin
                ? 'Ingresá el PIN de 4 dígitos generado para esta compra. Al validarlo, la entrega quedará confirmada y los fondos del fideicomiso se liberarán al vendedor.'
                : '¿Confirmás que recibiste el producto o servicio conforme a lo acordado? Los fondos retenidos se liberarán en la cuenta del vendedor.'}
            </p>

            {requiresPin && (
              <div className="space-y-1.5">
                <label className="block text-xs font-black uppercase text-slate-600">
                  PIN de 4 dígitos
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={deliveryPinInput}
                  onChange={(e) => onDeliveryPinChange(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="0000"
                  className="w-full bg-slate-50 border-2 border-slate-300 focus:border-[#1a237e] rounded-2xl p-4 text-center font-mono text-2xl font-black tracking-[0.4em] outline-none"
                />
                {pinErrorText && (
                  <p className="text-xs font-bold text-[#d50000] text-center pt-1">
                    {pinErrorText}
                  </p>
                )}
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={onConfirmDelivery}
                disabled={actionLoading || (requiresPin && deliveryPinInput.length !== 4)}
                className="flex-1 px-4 py-3 bg-green-600 hover:bg-green-700 text-white font-black rounded-xl shadow disabled:opacity-50"
              >
                {actionLoading ? '⏳ Validando...' : 'Confirmar y Liberar'}
              </button>
              <button
                type="button"
                onClick={onCloseConfirmModal}
                className="flex-1 px-4 py-3 bg-white border border-gray-200 text-gray-600 font-bold rounded-xl hover:bg-gray-50"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {showDisputeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
          <div className="bg-white border border-gray-100 rounded-3xl p-8 max-w-md w-full shadow-2xl">
            <h3 className="text-2xl font-black text-[#d50000] mb-2">⚖️ Iniciar Disputa</h3>
            <p className="text-gray-600 text-sm mb-4">
              Los fondos se mantendrán retenidos y un administrador de Mission Vende revisará el
              caso. Explica detalladamente el problema:
            </p>
            <textarea
              value={disputeReason}
              onChange={(e) => onDisputeReasonChange(e.target.value)}
              placeholder="Ej: El producto llegó roto / El servicio no se prestó..."
              className="w-full bg-slate-50 border border-gray-200 rounded-xl p-4 min-h-[120px] outline-none focus:ring-2 focus:ring-[#d50000] mb-6 text-sm"
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onOpenDispute}
                disabled={actionLoading || disputeReason.trim().length < 20}
                className="flex-1 px-4 py-3 bg-[#d50000] hover:bg-red-700 text-white font-black rounded-xl shadow disabled:opacity-50"
              >
                {actionLoading ? '⏳' : 'Abrir Disputa'}
              </button>
              <button
                type="button"
                onClick={onCloseDisputeModal}
                className="flex-1 px-4 py-3 bg-white border border-gray-200 text-gray-600 font-bold rounded-xl hover:bg-gray-50"
              >
                Cancelar
              </button>
            </div>
            {disputeReason.length > 0 && disputeReason.length < 20 && (
              <p className="text-xs text-red-500 mt-3 text-center">
                Escribe al menos 20 caracteres explicando tu situación.
              </p>
            )}
          </div>
        </div>
      )}

      {showOfferModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
          <div className="bg-white border border-gray-100 rounded-3xl p-8 max-w-md w-full shadow-2xl">
            <h3 className="text-2xl font-black text-gray-900 mb-2">Crear Oferta de Pago</h3>
            <p className="text-gray-500 text-sm mb-6">
              El comprador recibirá un botón para pagarte a través de la pasarela segura. Tu anuncio
              dejará de recibir ofertas.
            </p>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">
              Precio Total ($)
            </label>
            <input
              type="number"
              value={offerAmount}
              onChange={(e) => onOfferAmountChange(e.target.value)}
              placeholder="Ej: 50000"
              className="w-full bg-slate-50 border border-gray-200 rounded-xl p-4 text-xl font-black text-[#1a237e] outline-none focus:ring-2 focus:ring-[#1a237e] mb-4 text-center"
            />
            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">
              Concepto Breve
            </label>
            <input
              type="text"
              value={offerDescription}
              onChange={(e) => onOfferDescriptionChange(e.target.value)}
              placeholder="Mano de obra y materiales"
              className="w-full bg-slate-50 border border-gray-200 rounded-xl p-3 outline-none focus:ring-2 focus:ring-[#1a237e] mb-6"
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onGenerateOffer}
                disabled={actionLoading || !offerAmount}
                className="flex-1 px-4 py-3 bg-purple-600 hover:bg-purple-700 text-white font-black rounded-xl shadow disabled:opacity-50"
              >
                {actionLoading ? '⏳' : 'Generar Link'}
              </button>
              <button
                type="button"
                onClick={onCloseOfferModal}
                className="flex-1 px-4 py-3 bg-white border border-gray-200 text-gray-600 font-bold rounded-xl hover:bg-gray-50"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}