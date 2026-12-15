// app/chat/[id]/components/ChatStatusBanner.tsx
"use client";

import React from 'react';

type Props = {
  isTransaction: boolean;
  transaction?: {
    id: string;
    state: string;
    amount: number;
  };
  isBuyerOrCreator: boolean;
  buyerPin: string | null | undefined;
  requiresPin: boolean;
  shipment?: {
    status: string;
    trackingNumber?: string | null;
  } | null;
  actionLoading: boolean;
  onOpenOfferModal: () => void;
  onSimulatePayment: () => void;
  onOpenConfirmModal: (prefillPin: string) => void;
  onOpenDisputeModal: () => void;
};

export default function ChatStatusBanner({
  isTransaction,
  transaction,
  isBuyerOrCreator,
  buyerPin,
  requiresPin,
  shipment,
  actionLoading,
  onOpenOfferModal,
  onSimulatePayment,
  onOpenConfirmModal,
  onOpenDisputeModal,
}: Props) {
  return (
    <div className="bg-white border-b border-gray-200 p-3 shadow-sm">
      <div className="container mx-auto max-w-4xl space-y-2.5 text-sm">
        {!isTransaction ? (
          <div className="w-full flex items-center justify-between bg-purple-50 p-3 rounded-xl border border-purple-100">
            <div className="flex items-center gap-3">
              <span className="text-2xl">🤝</span>
              <p className="text-purple-900 font-medium text-xs sm:text-sm">
                <strong>Conexión Directa.</strong> Acuerden por chat.
              </p>
            </div>
            {!isBuyerOrCreator && (
              <button
                type="button"
                onClick={onOpenOfferModal}
                className="bg-purple-600 hover:bg-purple-700 text-white font-bold px-4 py-2 rounded-lg text-xs shadow-md transition-transform hover:-translate-y-0.5 shrink-0"
              >
                💳 Generar Oferta
              </button>
            )}
          </div>
        ) : transaction?.state === 'FUNDS_RELEASED' ? (
          <div className="w-full text-green-700 font-bold bg-green-50 p-3 rounded-xl text-center flex justify-between items-center px-4">
            <span>✅ Operación concluida exitosamente.</span>
            {isBuyerOrCreator && (
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event('forceReviewCheck'))}
                className="text-green-800 text-xs font-black underline hover:text-green-900"
              >
                Dejar una Reseña
              </button>
            )}
          </div>
        ) : transaction?.state === 'PENDING' ? (
          <div className="w-full flex justify-between items-center bg-yellow-50 p-3 rounded-xl border border-yellow-100 px-4">
            <div>
              <span className="font-bold text-yellow-800 block">
                Acuerdo de pago por ${Number(transaction.amount).toLocaleString('es-AR')}
              </span>
              {isBuyerOrCreator && (
                <span className="text-xs text-yellow-600">Asegura tu pago para avanzar.</span>
              )}
            </div>
            <div className="flex gap-2">
              {isBuyerOrCreator ? (
                <a
                  href={`/checkout/${transaction.id}`}
                  className="bg-yellow-500 hover:bg-yellow-600 text-white font-black px-4 py-2 rounded-xl shadow-md transition-transform hover:-translate-y-0.5 whitespace-nowrap text-xs flex items-center justify-center"
                >
                  💳 Ir a Pagar
                </a>
              ) : (
                <button
                  type="button"
                  onClick={onSimulatePayment}
                  disabled={actionLoading}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-black px-4 py-2 rounded-xl shadow-md transition-transform hover:-translate-y-0.5 whitespace-nowrap text-xs flex items-center justify-center"
                >
                  💰 Dar de Alta Pago (Test)
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap justify-between items-center gap-2 w-full px-2">
              <span className="text-gray-700 font-bold text-xs sm:text-sm">
                🛡️ Dinero protegido en fideicomiso.
              </span>
              {isBuyerOrCreator ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenConfirmModal(buyerPin || '')}
                    className="bg-green-600 hover:bg-green-700 text-white text-xs px-4 py-2 rounded-lg font-bold shadow transition-colors"
                  >
                    {requiresPin ? '🔐 Confirmar Recepción con PIN' : 'Liberar Dinero'}
                  </button>
                  <button
                    type="button"
                    onClick={onOpenDisputeModal}
                    className="text-[#d50000] hover:text-red-800 text-xs font-bold px-2 transition-colors"
                  >
                    Problema
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  {requiresPin ? (
                    <button
                      type="button"
                      onClick={() => onOpenConfirmModal('')}
                      className="bg-[#1a237e] hover:bg-[#121858] text-white text-xs font-black px-3.5 py-2 rounded-lg shadow-xs transition-colors"
                    >
                      🔑 Ingresar PIN de Entrega
                    </button>
                  ) : (
                    <span className="bg-blue-50 text-[#1a237e] text-xs font-black px-3 py-1.5 rounded-lg border border-blue-100">
                      ENTREGA EL PRODUCTO
                    </span>
                  )}
                </div>
              )}
            </div>

            {isBuyerOrCreator && buyerPin && (
              <div className="rounded-2xl bg-indigo-50 border border-indigo-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-xs text-slate-700">
                  <p className="font-black text-[#1a237e]">
                    🔐 Tu PIN personal de entrega (solo visible para vos)
                  </p>
                  <p className="text-slate-600 font-medium mt-0.5">
                    Entregá este código de 4 dígitos únicamente al recibir tu producto conforme.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-xl font-black tracking-[0.35em] bg-white text-[#1a237e] border-2 border-[#1a237e]/20 px-4 py-1.5 rounded-xl select-all">
                    {buyerPin}
                  </span>
                </div>
              </div>
            )}

            {shipment?.trackingNumber && (
              <div className="px-2 text-[11px] font-bold text-slate-500 flex items-center justify-between">
                <span>
                  🚚 Envío Neo Mandados • Tracking:{' '}
                  <span className="font-mono text-slate-800">{shipment.trackingNumber}</span>
                </span>
                <span>Estado: {shipment.status}</span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}