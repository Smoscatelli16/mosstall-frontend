// app/publicar/components/ProductVariantsEditor.tsx
"use client";

export interface VariantDraft {
  label: string;
  stock: string;
  price: string;
  sku: string;
}

interface ProductVariantsEditorProps {
  variants: VariantDraft[];
  onChange: (next: VariantDraft[]) => void;
}

export default function ProductVariantsEditor({
  variants,
  onChange,
}: ProductVariantsEditorProps) {
  const handleAddVariant = () => {
    if (variants.length >= 30) return;
    onChange([...variants, { label: '', stock: '1', price: '', sku: '' }]);
  };

  const handleUpdate = (index: number, field: keyof VariantDraft, value: string) => {
    const next = [...variants];
    next[index] = { ...next[index], [field]: value };
    onChange(next);
  };

  const handleRemove = (index: number) => {
    onChange(variants.filter((_, idx) => idx !== index));
  };

  return (
    <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-black text-slate-900">
            Variantes con stock propio (Opcional)
          </h3>
          <p className="text-xs text-slate-500 font-medium">
            Ideal para talles, colores o capacidades. Si agregás variantes, el stock total se
            calculará automáticamente sumándolas.
          </p>
        </div>
        <button
          type="button"
          onClick={handleAddVariant}
          disabled={variants.length >= 30}
          className="px-3.5 py-2 rounded-xl bg-white hover:bg-indigo-50 text-[#1a237e] border border-indigo-200 font-black text-xs transition-colors disabled:opacity-40"
        >
          + Agregar variante
        </button>
      </div>

      {variants.length > 0 && (
        <div className="space-y-3">
          {variants.map((variant, idx) => (
            <div
              key={idx}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 p-3 rounded-xl bg-white border border-slate-200 items-end"
            >
              <div className="sm:col-span-5">
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Opción (Ej: Talle M · Negro) *
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={variant.label}
                  onChange={(e) => handleUpdate(idx, 'label', e.target.value)}
                  placeholder="Ej: Talle L - Azul"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#1a237e]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Stock *
                </label>
                <input
                  type="number"
                  min="0"
                  max="100000"
                  value={variant.stock}
                  onChange={(e) => handleUpdate(idx, 'stock', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-black text-slate-900 outline-none focus:border-[#1a237e]"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Precio propio (Opcional)
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={variant.price}
                  onChange={(e) => handleUpdate(idx, 'price', e.target.value)}
                  placeholder="Igual al base"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#1a237e]"
                />
              </div>

              <div className="sm:col-span-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  className="w-full sm:w-auto px-3 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-[#d50000] text-xs font-black transition-colors"
                >
                  Quitar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}