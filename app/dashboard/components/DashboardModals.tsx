// app/dashboard/components/DashboardModals.tsx
"use client";

import PosDigitalModal from './PosDigitalModal';

interface DashboardModalsProps {
  // Modal Reseña
  isReviewModalOpen: boolean;
  reviewProductTitle: string;
  rating: number;
  comment: string;
  isSubmittingReview: boolean;
  onRatingChange: (value: number) => void;
  onCommentChange: (value: string) => void;
  onCloseReviewModal: () => void;
  onSubmitReview: () => void;

  // Modal POS Digital
  isPosModalOpen: boolean;
  posStep: 'INPUT' | 'QR';
  posAmount: string;
  posPaymentUrl: string | null;
  onPosAmountChange: (value: string) => void;
  onClosePosModal: () => void;
  onGeneratePayment: () => void;

  // Modal Disputa
  disputeTxId: string | null;
  disputeReason: string;
  onDisputeReasonChange: (value: string) => void;
  onCloseDisputeModal: () => void;
  onConfirmDispute: () => void;

  // Modal Stock
  stockTargetProduct: { id: string; title: string } | null;
  stockInputValue: string;
  onStockInputChange: (value: string) => void;
  onCloseStockModal: () => void;
  onConfirmStockUpdate: () => void;
}

export default function DashboardModals({
  isReviewModalOpen,
  reviewProductTitle,
  rating,
  comment,
  isSubmittingReview,
  onRatingChange,
  onCommentChange,
  onCloseReviewModal,
  onSubmitReview,
  isPosModalOpen,
  posStep,
  posAmount,
  posPaymentUrl,
  onPosAmountChange,
  onClosePosModal,
  onGeneratePayment,
  disputeTxId,
  disputeReason,
  onDisputeReasonChange,
  onCloseDisputeModal,
  onConfirmDispute,
  stockTargetProduct,
  stockInputValue,
  onStockInputChange,
  onCloseStockModal,
  onConfirmStockUpdate,
}: DashboardModalsProps) {
  const trimmedDisputeLen = disputeReason.trim().length;

  return (
    <>
      {/* Modal de Reseña */}
      {isReviewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="bg-white border border-gray-100 p-8 rounded-[2rem] w-full max-w-md shadow-2xl relative animate-in fade-in zoom-in duration-200">
            <button
              type="button"
              onClick={onCloseReviewModal}
              className="absolute top-5 right-5 text-gray-400 hover:text-[#d50000] font-black text-xl"
            >
              ×
            </button>
            <h2 className="text-2xl font-black mb-1 text-center text-gray-900">
              Calificar Experiencia
            </h2>
            {reviewProductTitle && (
              <p className="text-xs font-semibold text-gray-500 text-center truncate">
                {reviewProductTitle}
              </p>
            )}
            <div className="flex justify-center gap-2 mb-6 mt-4">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => onRatingChange(star)}
                  className={`text-4xl transition-transform hover:scale-110 focus:outline-none ${
                    rating >= star ? 'text-yellow-400' : 'text-gray-200'
                  }`}
                >
                  ★
                </button>
              ))}
            </div>
            <textarea
              maxLength={800}
              className="w-full bg-slate-50 border border-gray-200 rounded-xl p-4 text-gray-900 font-medium focus:ring-2 focus:ring-[#1a237e] outline-none mb-6 h-28 resize-none shadow-inner"
              placeholder="Escribe un comentario sobre tu experiencia..."
              value={comment}
              onChange={(e) => onCommentChange(e.target.value)}
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onCloseReviewModal}
                disabled={isSubmittingReview}
                className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-bold hover:bg-gray-50 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={onSubmitReview}
                disabled={isSubmittingReview}
                className="flex-1 py-3 rounded-xl bg-[#1a237e] hover:bg-[#121858] disabled:opacity-50 text-white font-black shadow-md flex justify-center items-center"
              >
                {isSubmittingReview ? <span className="animate-spin">⏳</span> : 'Enviar Reseña'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal POS Digital con QR */}
      <PosDigitalModal
        isOpen={isPosModalOpen}
        step={posStep}
        amount={posAmount}
        paymentUrl={posPaymentUrl}
        onAmountChange={onPosAmountChange}
        onClose={onClosePosModal}
        onGeneratePayment={onGeneratePayment}
      />

      {/* Modal de Disputa */}
      {disputeTxId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="bg-white border border-gray-100 p-7 rounded-3xl w-full max-w-md shadow-2xl space-y-4">
            <h2 className="text-xl font-black text-[#d50000]">Iniciar Disputa</h2>
            <p className="text-xs text-gray-600 font-medium">
              Describí brevemente el problema (mínimo 20 caracteres). Retendremos los fondos mientras
              nuestro equipo revisa el caso.
            </p>
            <textarea
              maxLength={1000}
              value={disputeReason}
              onChange={(e) => onDisputeReasonChange(e.target.value)}
              placeholder="Ej: El producto llegó dañado o no coincide con lo publicado..."
              className="w-full bg-slate-50 border border-gray-200 rounded-xl p-3.5 text-sm outline-none focus:border-[#d50000] h-28 resize-none"
            />
            {trimmedDisputeLen > 0 && trimmedDisputeLen < 20 && (
              <p className="text-[11px] font-bold text-[#d50000]">
                Faltan {20 - trimmedDisputeLen} caracteres para habilitar el envío.
              </p>
            )}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onCloseDisputeModal}
                className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-bold text-sm hover:bg-gray-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={onConfirmDispute}
                disabled={trimmedDisputeLen < 20}
                className="flex-1 py-3 rounded-xl bg-[#d50000] hover:bg-[#b30000] disabled:opacity-50 text-white font-black text-sm"
              >
                Abrir Disputa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Actualización de Stock */}
      {stockTargetProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="bg-white border border-gray-100 p-7 rounded-3xl w-full max-w-sm shadow-2xl space-y-4">
            <h2 className="text-xl font-black text-gray-900">Actualizar Stock</h2>
            <p className="text-xs text-gray-500 font-semibold truncate">
              {stockTargetProduct.title}
            </p>
            <div>
              <label className="block text-xs font-bold text-gray-600 uppercase mb-1.5">
                Unidades disponibles
              </label>
              <input
                type="number"
                min="0"
                max="100000"
                value={stockInputValue}
                onChange={(e) => onStockInputChange(e.target.value)}
                className="w-full bg-slate-50 border border-gray-200 rounded-xl p-3.5 text-xl font-black text-[#1a237e] text-center outline-none focus:border-[#1a237e]"
              />
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onCloseStockModal}
                className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-bold text-sm hover:bg-gray-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={onConfirmStockUpdate}
                className="flex-1 py-3 rounded-xl bg-[#1a237e] hover:bg-[#121858] text-white font-black text-sm"
              >
                Guardar Stock
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}