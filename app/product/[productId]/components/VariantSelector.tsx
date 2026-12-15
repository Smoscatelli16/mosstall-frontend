// app/product/[productId]/components/VariantSelector.tsx
"use client";

import { CurrencyCode, formatProductPrice } from '../../../../lib/currency';
import { ProductVariant } from '../types';

interface VariantSelectorProps {
  variants: ProductVariant[];
  selectedVariantId: string | null;
  selectedVariant: ProductVariant | null;
  productCurrency: CurrencyCode;
  onSelect: (variantId: string) => void;
}

export default function VariantSelector({
  variants,
  selectedVariantId,
  selectedVariant,
  productCurrency,
  onSelect,
}: VariantSelectorProps) {
  if (variants.length === 0) return null;

  return (
    <div className="mb-5 p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-black text-slate-900 uppercase tracking-wider">
          Elegí una opción *
        </p>
        {selectedVariant && (
          <span className="text-[11px] font-bold text-[#1a237e]">
            {selectedVariant.stock <= 3
              ? `¡Últimas ${selectedVariant.stock} unid.!`
              : `${selectedVariant.stock} disponibles`}
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {variants.map((variant) => {
          const outOfStock = variant.stock <= 0;
          const isSelected = selectedVariantId === variant.id;
          return (
            <button
              key={variant.id}
              type="button"
              disabled={outOfStock}
              onClick={() => onSelect(variant.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-black border transition-all text-left ${
                outOfStock
                  ? 'bg-slate-100 text-slate-400 border-slate-200 line-through cursor-not-allowed'
                  : isSelected
                    ? 'bg-[#1a237e] text-white border-[#1a237e] shadow-xs'
                    : 'bg-white text-slate-800 border-slate-200 hover:border-[#1a237e]/50'
              }`}
            >
              <span>{variant.label}</span>
              {outOfStock ? (
                <span className="ml-1.5 text-[10px] font-bold text-slate-400">Sin stock</span>
              ) : variant.stock <= 3 ? (
                <span
                  className={`ml-1.5 text-[10px] font-bold ${
                    isSelected ? 'text-amber-300' : 'text-amber-700'
                  }`}
                >
                  (Últimas)
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {selectedVariant &&
        typeof selectedVariant.price === 'number' &&
        selectedVariant.price > 0 && (
          <p className="text-xs font-bold text-slate-600 pt-1">
            Precio de esta opción:{' '}
            <span className="text-[#1a237e] font-black">
              {formatProductPrice(selectedVariant.price, productCurrency)}
            </span>
          </p>
        )}
    </div>
  );
}