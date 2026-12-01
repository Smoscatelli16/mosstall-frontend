// app/publicar/components/CategorySelector.tsx
"use client";

import { useMemo, useState } from 'react';

export type Category = {
  id: string;
  name: string;
  slug: string;
  children?: Category[];
};

export type ListingType = 'PRODUCTO' | 'SERVICIO' | 'INFOPRODUCTO';

interface CategorySelectorProps {
  categories: Category[];
  type: ListingType;
  categoryId: string;
  selectedCategoryName: string;
  suggestedCategory: string;
  isLoading: boolean;
  loadError: boolean;
  onSelectCategory: (id: string, name: string) => void;
  onSuggestedCategoryChange: (value: string) => void;
  onLoadFallbackError: (message: string) => void;
}

export default function CategorySelector({
  categories,
  type,
  categoryId,
  selectedCategoryName,
  suggestedCategory,
  isLoading,
  loadError,
  onSelectCategory,
  onSuggestedCategoryChange,
  onLoadFallbackError,
}: CategorySelectorProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [categorySearch, setCategorySearch] = useState('');

  const showSuggestionInput = selectedCategoryName.toLowerCase().includes('otros');

  const typeFilteredRoots = useMemo(() => {
    if (!categories) return [];

    return categories.filter((root) => {
      const name = root.name.toLowerCase();
      const isVarios = name.includes('varios') || name.includes('otros /');

      if (type === 'SERVICIO') {
        return name.includes('servicio') || isVarios;
      } else if (type === 'INFOPRODUCTO') {
        return name.includes('infoproducto') || name.includes('digital') || isVarios;
      } else {
        return (
          !name.includes('servicio') &&
          !name.includes('infoproducto') &&
          !name.includes('digital')
        );
      }
    });
  }, [categories, type]);

  const groupedCategories = useMemo(() => {
    const search = categorySearch.toLowerCase();
    if (!search) return typeFilteredRoots;

    return typeFilteredRoots
      .map((root) => {
        if (root.name.toLowerCase().includes(search)) return root;

        const matchingChildren = root.children?.filter((child) =>
          child.name.toLowerCase().includes(search)
        );

        if (matchingChildren && matchingChildren.length > 0) {
          return { ...root, children: matchingChildren };
        }

        return null;
      })
      .filter(Boolean) as Category[];
  }, [typeFilteredRoots, categorySearch]);

  const selectGenericOther = () => {
    const searchTerms = ['otros', 'varios', 'otras'];
    const allSubCategories = categories.flatMap((c) => c.children || []);
    let target: Category | undefined;

    for (const term of searchTerms) {
      target = allSubCategories.find((c) => c.name.toLowerCase().includes(term));
      if (target) break;
    }

    if (!target) {
      const genericRoot = categories.find(
        (c) => c.name.toLowerCase().includes('varios') || c.name.toLowerCase().includes('otros')
      );
      if (genericRoot && genericRoot.children && genericRoot.children.length > 0) {
        target = genericRoot.children[0];
      }
    }

    if (!target && categories.length > 0) {
      target = categories[categories.length - 1];
    }

    if (target) {
      onSelectCategory(target.id, 'Otros (Especificar)');
      setCategorySearch('Otros (Especificar)');
      setIsDropdownOpen(false);
    } else {
      onLoadFallbackError(
        'No se pudo cargar el listado maestro de categorías. Intentá recargar la página.'
      );
    }
  };

  return (
    <>
      <div className="relative">
        <label className="mb-2 block text-sm font-bold text-gray-700 uppercase tracking-wide">
          Categoría
        </label>
        <div className="relative">
          <input
            type="text"
            placeholder={
              isLoading
                ? 'Cargando...'
                : `Buscar en ${
                    type === 'PRODUCTO'
                      ? 'Productos'
                      : type === 'SERVICIO'
                        ? 'Servicios'
                        : 'Infoproductos'
                  }...`
            }
            value={isDropdownOpen ? categorySearch : selectedCategoryName}
            onClick={() => !isLoading && setIsDropdownOpen(true)}
            onChange={(e) => {
              setCategorySearch(e.target.value);
              setIsDropdownOpen(true);
              if (e.target.value === '') {
                onSelectCategory('', '');
                onSuggestedCategoryChange('');
              }
            }}
            onFocus={() => {
              setCategorySearch('');
              setIsDropdownOpen(true);
            }}
            disabled={isLoading}
            className={`w-full rounded-xl border p-3.5 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#1a237e] transition-all ${
              categoryId
                ? 'bg-blue-50 border-[#1a237e]/40 shadow-inner'
                : 'bg-slate-50 border-gray-200'
            } ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
          />
          <div className="absolute right-4 top-4 pointer-events-none text-gray-400 font-bold text-xs">
            ▼
          </div>
          {categoryId && (
            <span className="absolute right-9 top-3.5 text-green-600 font-bold text-lg">✓</span>
          )}
        </div>

        {loadError && (
          <p className="text-[#d50000] text-xs mt-2 font-bold">Error cargando categorías.</p>
        )}

        {isDropdownOpen && !isLoading && (
          <div className="absolute z-50 w-full mt-2 bg-white border border-gray-100 rounded-xl shadow-xl max-h-80 overflow-y-auto">
            {groupedCategories.length > 0 ? (
              groupedCategories.map((root) => (
                <div key={root.id}>
                  <div className="px-5 py-2.5 bg-slate-50 text-[#1a237e] font-black text-xs uppercase tracking-widest border-b border-gray-100 sticky top-0">
                    {root.name}
                  </div>
                  {root.children?.map((child) => (
                    <div
                      key={child.id}
                      onClick={() => {
                        onSelectCategory(child.id, child.name);
                        if (!child.name.toLowerCase().includes('otros')) {
                          onSuggestedCategoryChange('');
                        }
                        setCategorySearch(child.name);
                        setIsDropdownOpen(false);
                      }}
                      className="px-6 py-3.5 hover:bg-blue-50 hover:text-[#1a237e] cursor-pointer text-sm text-gray-600 font-medium border-b border-gray-50 transition-colors"
                    >
                      {child.name}
                    </div>
                  ))}
                </div>
              ))
            ) : (
              <div className="p-5 text-center bg-slate-50">
                <p className="text-gray-500 text-sm mb-3 font-medium">
                  {categorySearch ? `No encontramos "${categorySearch}"` : 'No hay resultados'}
                </p>
                <button
                  type="button"
                  onClick={selectGenericOther}
                  className="text-[#1a237e] hover:text-[#121858] text-sm font-black underline"
                >
                  Seleccionar "Otros{' '}
                  {type === 'PRODUCTO' ? 'Productos' : type === 'SERVICIO' ? 'Servicios' : ''}"
                </button>
              </div>
            )}
          </div>
        )}
        {isDropdownOpen && (
          <div className="fixed inset-0 z-40" onClick={() => setIsDropdownOpen(false)} />
        )}
      </div>

      {showSuggestionInput && (
        <div className="animate-in fade-in slide-in-from-top-2 duration-300 p-5 bg-blue-50 rounded-xl border border-blue-100 shadow-inner">
          <label className="block text-[#1a237e] font-black mb-2 text-sm">
            ¿Qué estás publicando exactamente? <span className="text-[#d50000]">*</span>
          </label>
          <input
            type="text"
            value={suggestedCategory}
            onChange={(e) => onSuggestedCategoryChange(e.target.value)}
            className="w-full p-3.5 bg-white border border-gray-200 rounded-xl text-gray-900 font-medium focus:border-[#1a237e] focus:ring-2 focus:ring-[#1a237e] outline-none transition-all shadow-sm"
            placeholder="Ej: Miel de Yateí, Clases de Yoga, Monopatín..."
          />
          <p className="text-xs text-gray-500 mt-2 font-medium">
            Esto nos ayuda a crear la categoría correcta en el futuro.
          </p>
        </div>
      )}
    </>
  );
}