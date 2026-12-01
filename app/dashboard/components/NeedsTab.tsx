// app/dashboard/components/NeedsTab.tsx
"use client";

interface NeedItem {
  id: string;
  title: string;
  description: string;
  createdAt: string;
}

interface NeedsTabProps {
  needs: NeedItem[];
  processingId: string | null;
  onDeleteNeed: (needId: string) => void;
}

export default function NeedsTab({ needs, processingId, onDeleteNeed }: NeedsTabProps) {
  return (
    <div className="p-6">
      {needs.length === 0 ? (
        <div className="text-center py-10 bg-slate-50 rounded-2xl border border-dashed border-gray-200">
          <p className="text-4xl mb-4">🔍</p>
          <p className="text-gray-500 font-medium">
            No has publicado ningún pedido en el Mercado Inverso.
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {needs.map((need) => (
            <div
              key={need.id}
              className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 bg-white p-5 rounded-2xl border border-gray-200 shadow-sm"
            >
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="bg-purple-100 text-purple-800 text-[10px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider">
                    Buscando
                  </span>
                  <span className="text-xs text-gray-400 font-bold">
                    {new Date(need.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <h3 className="font-bold text-gray-900 text-lg">{need.title}</h3>
                <p className="text-sm text-gray-500 mt-1 line-clamp-1">{need.description}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onDeleteNeed(need.id)}
                  disabled={processingId === need.id}
                  className="text-xs font-bold text-red-600 hover:text-red-800 bg-red-50 hover:bg-red-100 px-4 py-2 rounded-lg transition-colors disabled:opacity-50"
                >
                  {processingId === need.id ? 'Cerrando...' : 'Borrar / Cerrar Pedido'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}