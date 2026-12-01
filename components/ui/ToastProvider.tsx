// components/ui/ToastProvider.tsx
"use client";

import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  title?: string;
  message: string;
}

export interface ConfirmDialogOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'primary' | 'danger';
}

interface ToastContextValue {
  showToast: (variant: ToastVariant, message: string, title?: string, durationMs?: number) => void;
  toast: {
    success: (message: string, title?: string) => void;
    error: (message: string, title?: string) => void;
    warning: (message: string, title?: string) => void;
    info: (message: string, title?: string) => void;
  };
  confirm: (options: ConfirmDialogOptions) => Promise<boolean>;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const VARIANT_STYLES: Record<
  ToastVariant,
  { border: string; badgeBg: string; badgeText: string; icon: string; defaultTitle: string }
> = {
  success: {
    border: 'border-emerald-200',
    badgeBg: 'bg-emerald-100',
    badgeText: 'text-emerald-800',
    icon: '✓',
    defaultTitle: 'Listo',
  },
  error: {
    border: 'border-red-200',
    badgeBg: 'bg-red-100',
    badgeText: 'text-[#d50000]',
    icon: '!',
    defaultTitle: 'Atención',
  },
  warning: {
    border: 'border-amber-200',
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-800',
    icon: '⚠',
    defaultTitle: 'Revisá este dato',
  },
  info: {
    border: 'border-indigo-200',
    badgeBg: 'bg-indigo-100',
    badgeText: 'text-[#1a237e]',
    icon: 'i',
    defaultTitle: 'Información',
  },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<{
    isOpen: boolean;
    options: ConfirmDialogOptions;
  } | null>(null);

  const confirmResolverRef = useRef<((value: boolean) => void) | null>(null);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (variant: ToastVariant, message: string, title?: string, durationMs = 4500) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-3), { id, variant, title, message }]);

      if (durationMs > 0) {
        setTimeout(() => {
          dismissToast(id);
        }, durationMs);
      }
    },
    [dismissToast]
  );

  const confirm = useCallback((options: ConfirmDialogOptions): Promise<boolean> => {
    return new Promise<boolean>((resolve) => {
      confirmResolverRef.current = resolve;
      setConfirmState({ isOpen: true, options });
    });
  }, []);

  const handleConfirmDecision = (accepted: boolean) => {
    setConfirmState(null);
    if (confirmResolverRef.current) {
      confirmResolverRef.current(accepted);
      confirmResolverRef.current = null;
    }
  };

  const contextValue = useMemo<ToastContextValue>(
    () => ({
      showToast,
      toast: {
        success: (message: string, title?: string) => showToast('success', message, title),
        error: (message: string, title?: string) => showToast('error', message, title, 5500),
        warning: (message: string, title?: string) => showToast('warning', message, title, 5000),
        info: (message: string, title?: string) => showToast('info', message, title),
      },
      confirm,
    }),
    [showToast, confirm]
  );

  return (
    <ToastContext.Provider value={contextValue}>
      {children}

      {/* Contenedor Global de Toasts Corporativos (Zona segura superior sin tapar CTAs inferiores) */}
      <div
        aria-live="polite"
        className="fixed top-16 sm:top-20 right-3 left-3 sm:left-auto sm:w-96 z-9998 flex flex-col gap-2.5 pointer-events-none pt-[env(safe-area-inset-top)]"
      >
        {toasts.map((item) => {
          const style = VARIANT_STYLES[item.variant];
          return (
            <div
              key={item.id}
              role="status"
              className={`pointer-events-auto bg-white border ${style.border} rounded-2xl p-3.5 shadow-xl flex items-start gap-3 animate-in fade-in slide-in-from-top-2 duration-200`}
            >
              <span
                className={`h-7 w-7 rounded-full ${style.badgeBg} ${style.badgeText} font-black text-xs flex items-center justify-center shrink-0 mt-0.5`}
              >
                {style.icon}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-black text-slate-900">
                  {item.title || style.defaultTitle}
                </p>
                <p className="text-xs font-medium text-slate-600 mt-0.5 leading-relaxed">
                  {item.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(item.id)}
                aria-label="Cerrar notificación"
                className="text-slate-400 hover:text-slate-700 text-xs font-black px-1 py-0.5 shrink-0"
              >
                ✕
              </button>
            </div>
          );
        })}
      </div>

      {/* Modal Global de Confirmación Corporativo (Reemplazo de window.confirm) */}
      {confirmState?.isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-9999 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] animate-in fade-in duration-150"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <span
                className={`h-10 w-10 rounded-2xl flex items-center justify-center font-black text-base shrink-0 ${
                  confirmState.options.variant === 'danger'
                    ? 'bg-red-50 text-[#d50000] border border-red-200'
                    : 'bg-indigo-50 text-[#1a237e] border border-indigo-200'
                }`}
              >
                {confirmState.options.variant === 'danger' ? '!' : '?'}
              </span>
              <div className="min-w-0">
                <h3 className="text-lg font-black text-slate-900 leading-snug">
                  {confirmState.options.title}
                </h3>
                <p className="text-sm text-slate-600 font-medium mt-1.5 leading-relaxed whitespace-pre-line">
                  {confirmState.options.description}
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => handleConfirmDecision(false)}
                className="w-full sm:flex-1 py-3 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold transition-colors"
              >
                {confirmState.options.cancelLabel || 'Cancelar'}
              </button>
              <button
                type="button"
                onClick={() => handleConfirmDecision(true)}
                className={`w-full sm:flex-1 py-3 px-4 rounded-xl text-white text-sm font-black shadow-md transition-colors ${
                  confirmState.options.variant === 'danger'
                    ? 'bg-[#d50000] hover:bg-[#b30000]'
                    : 'bg-[#1a237e] hover:bg-[#121858]'
                }`}
              >
                {confirmState.options.confirmLabel || 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export const useToast = (): ToastContextValue => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast debe utilizarse dentro de <ToastProvider>.');
  }
  return ctx;
};