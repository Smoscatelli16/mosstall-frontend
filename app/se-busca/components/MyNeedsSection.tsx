// app/se-busca/components/MyNeedsSection.tsx
"use client";

export interface MyNeedItem {
  id: string;
  title: string;
  status: 'OPEN' | 'FULFILLED' | 'CANCELLED' | 'EXPIRED';
  estimatedBudget: number | null;
  createdAt: string;
  expiresAt?: string | null;
}

interface MyNeedsSectionProps {
  items: MyNeedItem[];
  renewingId: string | null;
  formatRelativeTime: (isoDate: string) => string;
  onRenew: (needId: string) => void;
}

export default function MyNeedsSection({
  items,
  renewingId,
  formatRelativeTime,
  onRenew,
}: MyNeedsSectionProps) {
  if (items.length === 0) return null;

  return (
    <section className="bg-white rounded-3xl border border-slate-200 p-5 md:p-6 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-black text-slate-900">
          Mis pedidos publicados ({items.length})
        </h2>
        <span className="text-[11px] font-semibold text-slate-500">
          Los pedidos sin actividad se archivan a los 30 días
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {items.map((item) => {
          const canRenew = item.status === 'EXPIRED' || item.status === 'CANCELLED';
          return (
            <div
              key={item.id}
              className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-black text-slate-900 truncate">{item.title}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span
                    className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                      item.status === 'OPEN'
                        ? 'bg-emerald-100 text-emerald-800'
                        : item.status === 'EXPIRED'
                          ? 'bg-amber-100 text-amber-800'
                          : item.status === 'FULFILLED'
                            ? 'bg-blue-100 text-[#1a237e]'
                            : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {item.status === 'OPEN'
                      ? 'Activo'
                      : item.status === 'EXPIRED'
                        ? 'Archivado (30d)'
                        : item.status === 'FULFILLED'
                          ? 'Concretado'
                          : 'Cancelado'}
                  </span>
                  <span className="text-[11px] text-slate-400 font-semibold">
                    {formatRelativeTime(item.createdAt)}
                  </span>
                </div>
              </div>

              {canRenew && (
                <button
                  type="button"
                  onClick={() => onRenew(item.id)}
                  disabled={renewingId === item.id}
                  className="shrink-0 px-3 py-2 rounded-xl bg-[#1a237e] hover:bg-[#121858] disabled:opacity-50 text-white font-black text-xs transition-colors"
                >
                  {renewingId === item.id ? 'Reactivando...' : '🔄 Reactivar 30d'}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}