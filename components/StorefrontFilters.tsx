// components/StorefrontFilters.tsx
"use client";

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useEffect, useMemo } from 'react';
import { CategoryNode, ListingType, filterTreeByStoreType } from '../lib/categoryTree';

export default function StorefrontFilters({ categories }: { categories: CategoryNode[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlSearch = searchParams.get('search') || '';
  const urlCategoryId = searchParams.get('categoryId') || '';
  const urlMinPrice = searchParams.get('minPrice') || '';
  const urlMaxPrice = searchParams.get('maxPrice') || '';
  const urlCondition = searchParams.get('condition') || '';
  const urlCurrency = searchParams.get('currency') || '';
  const urlSort = searchParams.get('sort') || 'newest';
  const urlType = (searchParams.get('type') || '') as ListingType | '';

  const [searchTerm, setSearchTerm] = useState(urlSearch);
  const [selectedCategoryId, setSelectedCategoryId] = useState(urlCategoryId);
  const [minPrice, setMinPrice] = useState(urlMinPrice);
  const [maxPrice, setMaxPrice] = useState(urlMaxPrice);
  const [condition, setCondition] = useState(urlCondition);
  const [currency, setCurrency] = useState(urlCurrency);
  const [sortOrder, setSortOrder] = useState(urlSort);
  const [showFilters, setShowFilters] = useState(false);

  // Sincronización externa cuando el usuario hace clic en breadcrumbs, pestañas de tipo o píldoras
  useEffect(() => {
    setSearchTerm(urlSearch);
    setSelectedCategoryId(urlCategoryId);
    setMinPrice(urlMinPrice);
    setMaxPrice(urlMaxPrice);
    setCondition(urlCondition);
    setCurrency(urlCurrency);
    setSortOrder(urlSort);
  }, [urlSearch, urlCategoryId, urlMinPrice, urlMaxPrice, urlCondition, urlCurrency, urlSort]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      const nextParams = new URLSearchParams();

      if (urlType) nextParams.set('type', urlType);
      if (searchTerm.trim()) nextParams.set('search', searchTerm.trim());
      if (selectedCategoryId) nextParams.set('categoryId', selectedCategoryId);
      if (minPrice) nextParams.set('minPrice', minPrice);
      if (maxPrice) nextParams.set('maxPrice', maxPrice);
      if (condition) nextParams.set('condition', condition);
      if (currency) nextParams.set('currency', currency);
      if (sortOrder && sortOrder !== 'newest') nextParams.set('sort', sortOrder);

      const currentParams = new URLSearchParams(searchParams.toString());
      currentParams.delete('page');

      const nextQuery = nextParams.toString();
      const currentQuery = currentParams.toString();

      if (nextQuery !== currentQuery) {
        router.push(nextQuery ? `/?${nextQuery}` : '/');
      }
    }, 350);

    return () => clearTimeout(timeoutId);
  }, [
    searchTerm,
    selectedCategoryId,
    minPrice,
    maxPrice,
    condition,
    currency,
    sortOrder,
    urlType,
    searchParams,
    router,
  ]);

  const visibleRoots = useMemo(
    () => filterTreeByStoreType(categories, urlType),
    [categories, urlType]
  );

  const activeFiltersCount = [
    selectedCategoryId,
    minPrice,
    maxPrice,
    condition,
    currency,
    sortOrder !== 'newest' ? sortOrder : '',
  ].filter(Boolean).length;

  return (
    <div className="bg-[#1a237e] border-b border-[#121858] sticky top-0 z-40 shadow-lg">
      <div className="container mx-auto px-4 py-3">
        {/* LÍNEA PRINCIPAL COMPACTA */}
        <div className="flex items-center gap-2 md:gap-3 w-full max-w-5xl mx-auto">
          <div className="flex flex-grow bg-white rounded-xl overflow-hidden shadow-inner border border-transparent focus-within:border-blue-400 transition-colors">
            <input
              type="text"
              placeholder="Buscar en Mission Vende..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-transparent text-gray-900 px-4 py-2.5 outline-none text-sm md:text-base font-medium placeholder-gray-400"
            />
            <button
              type="button"
              onClick={() => {
                const nextParams = new URLSearchParams(searchParams.toString());
                nextParams.delete('page');
                if (searchTerm.trim()) nextParams.set('search', searchTerm.trim());
                else nextParams.delete('search');
                router.push(nextParams.toString() ? `/?${nextParams.toString()}` : '/');
              }}
              className="bg-[#d50000] hover:bg-red-700 text-white px-4 md:px-6 py-2.5 font-black text-sm md:text-base transition-colors flex items-center justify-center shrink-0"
            >
              <span className="hidden md:inline">Buscar</span>
              <span className="md:hidden text-lg">🔍</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            className={`shrink-0 flex items-center justify-center gap-1.5 px-3 md:px-5 py-2.5 rounded-xl border font-bold text-sm transition-colors ${
              showFilters
                ? 'bg-white text-[#1a237e] border-white shadow-sm'
                : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
            }`}
          >
            <span className="hidden md:inline">Filtros</span>
            ⚙️
            {activeFiltersCount > 0 && (
              <span className="bg-[#d50000] text-white text-[10px] px-1.5 py-0.5 rounded-full shadow-sm">
                {activeFiltersCount}
              </span>
            )}
          </button>
        </div>

        {/* ÁREA DE FILTROS DESPLEGABLE (Combinables sin resetear entre sí) */}
        <div
          className={`transition-all duration-300 ease-in-out overflow-hidden max-w-5xl mx-auto flex flex-wrap items-center gap-3 text-sm font-bold ${
            showFilters ? 'max-h-[420px] opacity-100 pt-4 pb-1' : 'max-h-0 opacity-0 m-0'
          }`}
        >
          <select
            value={selectedCategoryId}
            onChange={(e) => setSelectedCategoryId(e.target.value)}
            aria-label="Filtrar por categoría"
            className="w-full md:w-auto max-w-full bg-white/10 text-white border-none rounded-xl px-4 py-2.5 hover:bg-white/20 cursor-pointer outline-none transition-colors focus:ring-2 focus:ring-white/50"
          >
            <option value="" className="text-gray-900 bg-white font-bold">
              Todas las Categorías
            </option>
            {visibleRoots.map((root) => (
              <optgroup
                key={root.id}
                label={root.name}
                className="text-[#1a237e] bg-slate-50 font-black"
              >
                <option value={root.id} className="font-black text-[#1a237e] bg-white">
                  Todo en {root.name}
                </option>
                {root.children?.map((sub) => (
                  <option key={sub.id} value={sub.id} className="font-bold text-gray-900 bg-white">
                    └ {sub.name}
                  </option>
                ))}
                {root.children?.flatMap((sub) =>
                  (sub.children || []).map((leaf) => (
                    <option
                      key={leaf.id}
                      value={leaf.id}
                      className="font-medium text-gray-700 bg-white"
                    >
                      &nbsp;&nbsp;• {sub.name} › {leaf.name}
                    </option>
                  ))
                )}
              </optgroup>
            ))}
          </select>

          <select
            value={condition}
            onChange={(e) => setCondition(e.target.value)}
            aria-label="Filtrar por condición"
            className="w-full md:w-auto bg-white/10 text-white border-none rounded-xl px-4 py-2.5 hover:bg-white/20 cursor-pointer outline-none transition-colors"
          >
            <option value="" className="text-gray-900 bg-white font-bold">
              Condición (Todas)
            </option>
            <option value="NUEVO" className="text-gray-800 bg-white">
              Nuevo
            </option>
            <option value="USADO" className="text-gray-800 bg-white">
              Usado
            </option>
          </select>

          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            aria-label="Filtrar por moneda"
            className="w-full md:w-auto bg-white/10 text-white border-none rounded-xl px-4 py-2.5 hover:bg-white/20 cursor-pointer outline-none transition-colors"
          >
            <option value="" className="text-gray-900 bg-white font-bold">
              Moneda (Todas)
            </option>
            <option value="ARS" className="text-gray-800 bg-white">
              Pesos (ARS $)
            </option>
            <option value="USD" className="text-gray-800 bg-white">
              Dólares (U$S)
            </option>
          </select>

          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            aria-label="Ordenar resultados"
            className="w-full md:w-auto bg-white/10 text-white border-none rounded-xl px-4 py-2.5 hover:bg-white/20 cursor-pointer outline-none transition-colors"
          >
            <option value="newest" className="text-gray-900 bg-white font-bold">
              Más Recientes
            </option>
            <option value="price_asc" className="text-gray-800 bg-white">
              Menor Precio
            </option>
            <option value="price_desc" className="text-gray-800 bg-white">
              Mayor Precio
            </option>
          </select>

          {/* Rango de Precios */}
          <div className="w-full md:w-auto flex items-center justify-between gap-2 bg-white/10 rounded-xl px-4 py-2.5">
            <span className="text-white/70 font-black">$</span>
            <input
              type="number"
              placeholder="Mínimo"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              className="w-1/2 md:w-20 bg-transparent text-white text-sm outline-none placeholder-white/50 font-bold"
            />
            <span className="text-white/30 font-bold">-</span>
            <input
              type="number"
              placeholder="Máximo"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="w-1/2 md:w-20 bg-transparent text-white text-sm outline-none placeholder-white/50 font-bold text-right md:text-left"
            />
          </div>

          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategoryId('');
                setMinPrice('');
                setMaxPrice('');
                setCondition('');
                setCurrency('');
                setSortOrder('newest');
              }}
              className="w-full md:w-auto text-xs text-white/80 hover:text-white font-bold underline transition-colors pt-1 md:pt-0"
            >
              Limpiar Filtros
            </button>
          )}
        </div>
      </div>
    </div>
  );
}