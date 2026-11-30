// src/components/ConfirmActionModal.tsx
"use client";

import { useEffect } from 'react';

interface ConfirmActionModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'primary' | 'danger';
  summary?: {
    title: string;
    price?: string;
    subtitle?: string;
    image?: string | null;
  };
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmActionModal({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'primary',
  summary,
  isLoading = false,
  onConfirm,
  onCancel,
}: ConfirmActionModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-150"
      onClick={() => !isLoading && onCancel()}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-3">
          <h3 className="text-lg font-black text-slate-900 leading-snug">
            {title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="text-slate-400 hover:text-slate-700 text-xl leading-none px-1 transition-colors disabled:opacity-50"
            aria-label="Cerrar"
          >
            &times;
          </button>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed mb-4">
          {description}
        </p>

        {summary && (
          <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 mb-5">
            {summary.image ? (
              <img
                src={summary.image}
                alt={summary.title}
                className="w-12 h-12 rounded-lg object-cover bg-white border border-slate-200 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-lg shrink-0">
                🔒
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-900 truncate">
                {summary.title}
              </p>
              {summary.subtitle && (
                <p className="text-xs text-slate-500 truncate">{summary.subtitle}</p>
              )}
              {summary.price && (
                <p className="text-sm font-black text-[#1a237e] mt-0.5">
                  {summary.price}
                </p>
              )}
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="px-4 py-2.5 rounded-xl text-sm font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold text-white shadow-sm transition-all active:scale-[0.98] disabled:opacity-50 ${
              variant === 'danger'
                ? 'bg-[#d50000] hover:bg-red-700'
                : 'bg-[#1a237e] hover:bg-[#121858]'
            }`}
          >
            {isLoading ? 'Procesando...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}