// components/StorefrontFilters.tsx
"use client";

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useEffect, useMemo } from 'react';
import {
  CategoryNode,
  ListingType,
  filterTreeByStoreType,
  findCategoryPath,
} from '../lib/categoryTree';

export type MatchedSearchCategory = {
  id: string;
  name: string;
  count: number;
};

interface StorefrontFiltersProps {
  categories: CategoryNode[];
  matchedCategories?: MatchedSearchCategory[];
}

export default function StorefrontFilters({
  categories,
  matchedCategories = [],
}: StorefrontFiltersProps) {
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

  const isTextSearchActive = Boolean(urlSearch.trim());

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
      if (minPrice && Number(minPrice) >= 0) nextParams.set('minPrice', minPrice);
      if (maxPrice && Number(maxPrice) >= 0) nextParams.set('maxPrice', maxPrice);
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

  const selectedTrail = useMemo(
    () => (selectedCategoryId ? findCategoryPath(categories, selectedCategoryId) : []),
    [categories, selectedCategoryId]
  );

  const selectedLevel1Id = selectedTrail[0]?.id || '';
  const selectedLevel2Id = selectedTrail[1]?.id || '';
  const selectedLevel3Id = selectedTrail[2]?.id || '';

  const level1Node = useMemo(
    () => visibleRoots.find((r) => r.id === selectedLevel1Id) || selectedTrail[0] || null,
    [visibleRoots, selectedLevel1Id, selectedTrail]
  );

  const level2Options = useMemo(() => level1Node?.children || [], [level1Node]);

  const level2Node = useMemo(
    () => level2Options.find((s) => s.id === selectedLevel2Id) || selectedTrail[1] || null,
    [level2Options, selectedLevel2Id, selectedTrail]
  );

  const level3Options = useMemo(() => level2Node?.children || [], [level2Node]);

  const activeFiltersCount = [
    selectedCategoryId,
    minPrice,
    maxPrice,
    condition,
    currency,
    sortOrder !== 'newest' ? sortOrder : '',
  ].filter(Boolean).length;

  return (
    <div className="bg-[#1a237e] border-b border-[#121858] sticky top-14 z-40 shadow-lg">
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
            onClick={() => setShowFilters((prev) => !prev)}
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

        {/* ÁREA DE FILTROS CONTEXTUALES (Task 64.2) */}
        <div
          className={`transition-all duration-300 ease-in-out overflow-hidden max-w-5xl mx-auto ${
            showFilters ? 'max-h-[540px] opacity-100 pt-4 pb-1' : 'max-h-0 opacity-0 m-0'
          }`}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 text-sm font-bold">
            {/* En búsqueda por texto: mostrar solo subrubros reales de los resultados (sin categorías irrelevantes) */}
            {isTextSearchActive ? (
              (matchedCategories.length > 0 || selectedCategoryId) && (
                <select
                  value={selectedCategoryId}
                  onChange={(e) => setSelectedCategoryId(e.target.value)}
                  aria-label="Filtrar por rubro encontrado"
                  className="w-full bg-white/15 text-white border border-white/25 rounded-xl px-3.5 py-2.5 hover:bg-white/25 cursor-pointer outline-none transition-colors"
                >
                  <option value="" className="text-gray-900 bg-white font-bold">
                    Rubro: Todos los resultados
                  </option>
                  {matchedCategories.map((cat) => (
                    <option
                      key={cat.id}
                      value={cat.id}
                      className="text-gray-900 bg-white font-semibold"
                    >
                      {cat.name} ({cat.count})
                    </option>
                  ))}
                </select>
              )
            ) : (
              <>
                {/* Selector 1: Categoría Principal */}
                <select
                  value={selectedLevel1Id}
                  onChange={(e) => setSelectedCategoryId(e.target.value)}
                  aria-label="Categoría principal"
                  className="w-full bg-white/10 text-white border border-white/15 rounded-xl px-3.5 py-2.5 hover:bg-white/20 cursor-pointer outline-none transition-colors"
                >
                  <option value="" className="text-gray-900 bg-white font-bold">
                    Categoría: Todas
                  </option>
                  {visibleRoots.map((root) => (
                    <option
                      key={root.id}
                      value={root.id}
                      className="text-gray-900 bg-white font-semibold"
                    >
                      {root.name}
                    </option>
                  ))}
                </select>

                {/* Selector 2: Subcategoría */}
                {selectedLevel1Id && level2Options.length > 0 && (
                  <select
                    value={selectedLevel2Id}
                    onChange={(e) => setSelectedCategoryId(e.target.value || selectedLevel1Id)}
                    aria-label="Subcategoría"
                    className="w-full bg-white/15 text-white border border-white/25 rounded-xl px-3.5 py-2.5 hover:bg-white/25 cursor-pointer outline-none transition-colors"
                  >
                    <option value="" className="text-gray-900 bg-white font-bold">
                      Subcategoría: Todas en {level1Node?.name}
                    </option>
                    {level2Options.map((sub) => (
                      <option
                        key={sub.id}
                        value={sub.id}
                        className="text-gray-900 bg-white font-semibold"
                      >
                        {sub.name}
                      </option>
                    ))}
                  </select>
                )}

                {/* Selector 3: Tipo Específico */}
                {selectedLevel2Id && level3Options.length > 0 && (
                  <select
                    value={selectedLevel3Id}
                    onChange={(e) => setSelectedCategoryId(e.target.value || selectedLevel2Id)}
                    aria-label="Tipo específico"
                    className="w-full bg-white/15 text-white border border-white/25 rounded-xl px-3.5 py-2.5 hover:bg-white/25 cursor-pointer outline-none transition-colors"
                  >
                    <option value="" className="text-gray-900 bg-white font-bold">
                      Tipo: Todos en {level2Node?.name}
                    </option>
                    {level3Options.map((leaf) => (
                      <option
                        key={leaf.id}
                        value={leaf.id}
                        className="text-gray-900 bg-white font-semibold"
                      >
                        {leaf.name}
                      </option>
                    ))}
                  </select>
                )}
              </>
            )}

            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
              aria-label="Filtrar por condición"
              className="w-full bg-white/10 text-white border border-white/15 rounded-xl px-3.5 py-2.5 hover:bg-white/20 cursor-pointer outline-none transition-colors"
            >
              <option value="" className="text-gray-900 bg-white font-bold">
                Condición: Todas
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
              className="w-full bg-white/10 text-white border border-white/15 rounded-xl px-3.5 py-2.5 hover:bg-white/20 cursor-pointer outline-none transition-colors"
            >
              <option value="" className="text-gray-900 bg-white font-bold">
                Moneda: Todas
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
              className="w-full bg-white/10 text-white border border-white/15 rounded-xl px-3.5 py-2.5 hover:bg-white/20 cursor-pointer outline-none transition-colors"
            >
              <option value="newest" className="text-gray-900 bg-white font-bold">
                Orden: Más Recientes
              </option>
              <option value="price_asc" className="text-gray-800 bg-white">
                Menor Precio
              </option>
              <option value="price_desc" className="text-gray-800 bg-white">
                Mayor Precio
              </option>
            </select>

            {/* Rango de Precios */}
            <div className="w-full flex items-center justify-between gap-2 bg-white/10 border border-white/15 rounded-xl px-3.5 py-2.5">
              <span className="text-white/70 font-black">$</span>
              <input
                type="number"
                min="0"
                placeholder="Mínimo"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                className="w-1/2 bg-transparent text-white text-sm outline-none placeholder-white/50 font-bold"
              />
              <span className="text-white/30 font-bold">-</span>
              <input
                type="number"
                min="0"
                placeholder="Máximo"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className="w-1/2 bg-transparent text-white text-sm outline-none placeholder-white/50 font-bold text-right"
              />
            </div>
          </div>

          {activeFiltersCount > 0 && (
            <div className="mt-3 flex justify-end">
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
                className="text-xs text-white/85 hover:text-white font-bold underline transition-colors"
              >
                Limpiar Filtros
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}