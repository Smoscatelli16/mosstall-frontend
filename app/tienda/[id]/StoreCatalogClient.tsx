// app/tienda/[id]/StoreCatalogClient.tsx
"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import ProductCard from '../../../components/ProductCard';

interface StoreCatalogClientProps {
  products: any[];
  isService: boolean;
}

type SortOption = 'recent' | 'price_asc' | 'price_desc';
type CurrencyFilter = 'ALL' | 'ARS' | 'USD';

const SORT_OPTIONS: Array<{ value: SortOption; label: string }> = [
  { value: 'recent', label: 'Más recientes' },
  { value: 'price_asc', label: 'Menor precio' },
  { value: 'price_desc', label: 'Mayor precio' },
];

export default function StoreCatalogClient({ products, isService }: StoreCatalogClientProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [currencyFilter, setCurrencyFilter] = useState<CurrencyFilter>('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);

  const sortMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isSortMenuOpen) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(event.target as Node)) {
        setIsSortMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsSortMenuOpen(false);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSortMenuOpen]);

  const hasUsdProducts = useMemo(
    () => products.some((p) => (p.currency || 'ARS') === 'USD'),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = products.filter((item) => {
      const itemCurrency = (item.currency || 'ARS').toUpperCase();
      if (currencyFilter !== 'ALL' && itemCurrency !== currencyFilter) {
        return false;
      }

      if (!q) return true;
      const titleMatch = String(item.title || '').toLowerCase().includes(q);
      const descMatch = String(item.description || '').toLowerCase().includes(q);
      const catMatch = String(item.category?.name || '').toLowerCase().includes(q);
      const brandMatch = String(item.brand || '').toLowerCase().includes(q);
      return titleMatch || descMatch || catMatch || brandMatch;
    });

    const sorted = [...list];
    if (sortBy === 'price_asc') {
      sorted.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    } else if (sortBy === 'price_desc') {
      sorted.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    } else {
      sorted.sort(
        (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
    }

    return sorted;
  }, [products, searchQuery, currencyFilter, sortBy]);

  const activeSortLabel =
    SORT_OPTIONS.find((opt) => opt.value === sortBy)?.label || 'Más recientes';

  if (products.length === 0) {
    return (
      <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-slate-200 shadow-xs">
        <p className="text-5xl mb-4">🏜️</p>
        <p className="text-xl font-black text-slate-800 mb-1.5">Vidriera sin publicaciones aún</p>
        <p className="text-slate-500 font-medium text-sm max-w-md mx-auto">
          Este comercio todavía no cargó artículos o servicios disponibles en su catálogo.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Barra de búsqueda y ordenamiento corporativo (sin <select> nativo móvil — Task 64.4) */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm">
            🔍
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isService
                ? 'Buscar dentro de los servicios de esta tienda...'
                : 'Buscar en el catálogo de esta tienda...'
            }
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 font-medium focus:border-[#1a237e] focus:ring-2 focus:ring-[#1a237e]/15 outline-none transition-all"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
          {hasUsdProducts && (
            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
              {(['ALL', 'ARS', 'USD'] as CurrencyFilter[]).map((curr) => (
                <button
                  key={curr}
                  type="button"
                  onClick={() => setCurrencyFilter(curr)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-black transition-colors ${
                    currencyFilter === curr
                      ? 'bg-[#1a237e] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {curr === 'ALL' ? 'Todos' : curr}
                </button>
              ))}
            </div>
          )}

          {/* Selector Custom Mission Vende */}
          <div className="relative flex-1 sm:flex-none" ref={sortMenuRef}>
            <button
              type="button"
              onClick={() => setIsSortMenuOpen((prev) => !prev)}
              aria-haspopup="listbox"
              aria-expanded={isSortMenuOpen}
              className={`w-full sm:w-auto min-w-[175px] flex items-center justify-between gap-2 bg-white border rounded-xl px-3.5 py-2.5 text-xs font-bold transition-all ${
                isSortMenuOpen
                  ? 'border-[#1a237e] text-[#1a237e] ring-2 ring-[#1a237e]/15'
                  : 'border-slate-200 text-slate-700 hover:border-slate-300'
              }`}
            >
              <span className="truncate">Orden: {activeSortLabel}</span>
              <span
                className={`text-[10px] text-slate-400 transition-transform duration-150 ${
                  isSortMenuOpen ? 'rotate-180 text-[#1a237e]' : ''
                }`}
              >
                ▾
              </span>
            </button>

            {isSortMenuOpen && (
              <div
                role="listbox"
                aria-label="Ordenar publicaciones de la tienda"
                className="absolute right-0 left-0 sm:left-auto mt-2 sm:w-52 bg-white border border-slate-200 rounded-2xl shadow-xl py-1.5 z-40 animate-in fade-in zoom-in-95 duration-150"
              >
                {SORT_OPTIONS.map((option) => {
                  const isSelected = sortBy === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        setSortBy(option.value);
                        setIsSortMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-4 py-2.5 text-left text-xs font-bold transition-colors ${
                        isSelected
                          ? 'bg-indigo-50 text-[#1a237e]'
                          : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <span>{option.label}</span>
                      {isSelected && <span className="text-[#1a237e] font-black">✓</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {filteredProducts.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-3xl border border-slate-200">
          <p className="text-lg font-black text-slate-800 mb-1">Sin coincidencias en esta tienda</p>
          <p className="text-sm text-slate-500 mb-4">
            Probá con otro término o limpiá los filtros activos.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setCurrencyFilter('ALL');
              setSortBy('recent');
            }}
            className="text-xs font-black text-[#1a237e] hover:underline"
          >
            Limpiar filtros
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}