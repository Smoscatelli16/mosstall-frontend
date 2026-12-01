// app/publicar/components/CategorySelector.tsx
"use client";

import { useEffect, useMemo, useState } from 'react';
import {
  CategoryNode,
  ListingType,
  filterTreeByStoreType,
  findCategoryPath,
  flattenCategoriesWithPath,
  searchCategoriesPredictively,
} from '../../../lib/categoryTree';

export type Category = CategoryNode;
export type { ListingType };

interface CategorySelectorProps {
  categories: CategoryNode[];
  type: ListingType;
  categoryId: string;
  selectedCategoryName?: string;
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
  selectedCategoryName = '',
  suggestedCategory,
  isLoading,
  loadError,
  onSelectCategory,
  onSuggestedCategoryChange,
  onLoadFallbackError,
}: CategorySelectorProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [isExplorerOpen, setIsExplorerOpen] = useState(!categoryId);
  const [activeLevel1Id, setActiveLevel1Id] = useState<string>('');
  const [activeLevel2Id, setActiveLevel2Id] = useState<string>('');

  const filteredRoots = useMemo(
    () => filterTreeByStoreType(categories, type),
    [categories, type]
  );

  const selectedPath = useMemo(
    () => (categoryId ? findCategoryPath(categories, categoryId) : []),
    [categories, categoryId]
  );

  const selectedBreadcrumb = useMemo(() => {
    if (selectedPath.length > 0) {
      return selectedPath.map((item) => item.name).join(' › ');
    }
    return selectedCategoryName;
  }, [selectedPath, selectedCategoryName]);

  // Si se abre el explorador y hay una categoría cargada (ej. en edición), pre-posicionamos los niveles
  useEffect(() => {
    if (selectedPath.length > 0) {
      setActiveLevel1Id(selectedPath[0]?.id || '');
      setActiveLevel2Id(selectedPath[1]?.id || '');
    } else if (filteredRoots.length === 1) {
      // En SERVICIO e INFOPRODUCTO hay 1 raíz principal: la desplegamos automáticamente
      setActiveLevel1Id(filteredRoots[0].id);
      setActiveLevel2Id('');
    } else {
      setActiveLevel1Id('');
      setActiveLevel2Id('');
    }
  }, [selectedPath, filteredRoots, type]);

  const activeLevel1Node = useMemo(
    () => filteredRoots.find((node) => node.id === activeLevel1Id) || null,
    [filteredRoots, activeLevel1Id]
  );

  const level2Nodes = useMemo(
    () => activeLevel1Node?.children || [],
    [activeLevel1Node]
  );

  const activeLevel2Node = useMemo(
    () => level2Nodes.find((node) => node.id === activeLevel2Id) || null,
    [level2Nodes, activeLevel2Id]
  );

  const level3Nodes = useMemo(
    () => activeLevel2Node?.children || [],
    [activeLevel2Node]
  );

  const predictiveResults = useMemo(
    () => searchCategoriesPredictively(filteredRoots, searchQuery, 14),
    [filteredRoots, searchQuery]
  );

  const showSuggestionInput = useMemo(() => {
    const label = selectedBreadcrumb.toLowerCase();
    return label.includes('otros') || label.includes('especificar');
  }, [selectedBreadcrumb]);

  const commitSelection = (node: CategoryNode, pathLabel?: string) => {
    const resolvedName = pathLabel || node.name;
    onSelectCategory(node.id, resolvedName);
    if (!resolvedName.toLowerCase().includes('otros') && !resolvedName.toLowerCase().includes('especificar')) {
      onSuggestedCategoryChange('');
    }
    setSearchQuery('');
    setIsExplorerOpen(false);
  };

  const selectGenericOther = () => {
    const flat = flattenCategoriesWithPath(filteredRoots);
    const otherEntry =
      flat.find(
        (entry) =>
          entry.isLeaf &&
          (entry.node.slug.includes('especificar') || entry.node.name.toLowerCase().includes('otros'))
      ) ||
      flat.find((entry) => entry.node.name.toLowerCase().includes('otros')) ||
      flat[flat.length - 1];

    if (otherEntry) {
      commitSelection(otherEntry.node, otherEntry.breadcrumbText);
    } else {
      onLoadFallbackError(
        'No se pudo cargar el listado maestro de categorías. Intentá recargar la página.'
      );
    }
  };

  const typeLabel =
    type === 'PRODUCTO'
      ? 'Productos'
      : type === 'SERVICIO'
        ? 'Servicios'
        : 'Infoproductos';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-sm font-bold text-gray-700 uppercase tracking-wide">
          Categoría ({typeLabel})
        </label>
        {categoryId && !isExplorerOpen && (
          <button
            type="button"
            onClick={() => setIsExplorerOpen(true)}
            className="text-xs font-black text-[#1a237e] hover:underline"
          >
            Cambiar categoría
          </button>
        )}
      </div>

      {/* Ruta seleccionada confirmada */}
      {categoryId && selectedBreadcrumb && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-indigo-50/80 border border-[#1a237e]/30 px-4 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-6 w-6 rounded-full bg-emerald-600 text-white text-xs font-black flex items-center justify-center shrink-0">
              ✓
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-wider text-[#1a237e]/70">
                Categoría seleccionada
              </p>
              <p className="text-sm font-black text-slate-900 truncate">{selectedBreadcrumb}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsExplorerOpen((prev) => !prev)}
            className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#1a237e] hover:bg-slate-50 shrink-0"
          >
            {isExplorerOpen ? 'Cerrar' : 'Cambiar'}
          </button>
        </div>
      )}

      {loadError && (
        <p className="text-[#d50000] text-xs font-bold">
          Error cargando el catálogo de categorías. Recargá la página.
        </p>
      )}

      {/* Selector Dual: Buscador Predictivo + Navegación por Niveles */}
      {isExplorerOpen && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 space-y-4">
          {/* 1. Buscador Predictivo Instantáneo */}
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm">
              🔍
            </span>
            <input
              type="text"
              disabled={isLoading}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isLoading
                  ? 'Cargando categorías...'
                  : type === 'PRODUCTO'
                    ? 'Escribí qué vendés (ej: auriculares, taladro, pick-up, zapatillas...)'
                    : type === 'SERVICIO'
                      ? 'Escribí tu servicio (ej: electricista, flete, aire acondicionado...)'
                      : 'Escribí tu infoproducto (ej: curso, ebook, plantilla, fitness...)'
              }
              className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-10 py-3 text-sm text-slate-900 font-medium focus:border-[#1a237e] focus:ring-2 focus:ring-[#1a237e]/15 outline-none transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 font-black text-xs px-1.5"
              >
                ✕
              </button>
            )}
          </div>

          {isLoading ? (
            <div className="py-8 text-center text-xs font-bold text-[#1a237e] animate-pulse">
              Cargando taxonomía multinivel...
            </div>
          ) : searchQuery.trim().length > 0 ? (
            /* Resultados Predictivos en 1 Clic con Ruta Completa */
            <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {predictiveResults.length > 0 ? (
                predictiveResults.map((entry) => (
                  <button
                    key={entry.node.id}
                    type="button"
                    onClick={() => commitSelection(entry.node, entry.breadcrumbText)}
                    className="w-full text-left px-4 py-3 hover:bg-indigo-50 transition-colors flex items-center justify-between gap-3 group"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-black text-slate-900 group-hover:text-[#1a237e] truncate">
                        {entry.node.name}
                      </p>
                      <p className="text-xs text-slate-500 font-medium truncate">
                        {entry.breadcrumbText}
                      </p>
                    </div>
                    <span className="text-[11px] font-black text-[#1a237e] bg-indigo-50 group-hover:bg-[#1a237e] group-hover:text-white px-2.5 py-1 rounded-lg shrink-0 transition-colors">
                      Elegir
                    </span>
                  </button>
                ))
              ) : (
                <div className="p-6 text-center space-y-2.5">
                  <p className="text-sm font-bold text-slate-600">
                    No encontramos coincidencias exactas para &quot;{searchQuery}&quot;
                  </p>
                  <button
                    type="button"
                    onClick={selectGenericOther}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1a237e] text-white text-xs font-black hover:bg-[#121858] transition-colors"
                  >
                    Usar &quot;Otros (Especificar categoría)&quot;
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* 2. Navegación Paso a Paso (Nivel 1 -> Nivel 2 -> Nivel 3) */
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                <span>O elegí paso a paso por rubro:</span>
                <button
                  type="button"
                  onClick={selectGenericOther}
                  className="text-[#1a237e] hover:underline font-black"
                >
                  ¿No está tu rubro? Sugerir
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* Columna Nivel 1 */}
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col max-h-64">
                  <div className="px-3.5 py-2 bg-slate-100 border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-600">
                    1. Categoría Principal
                  </div>
                  <div className="overflow-y-auto divide-y divide-slate-100">
                    {filteredRoots.map((root) => {
                      const hasChildren = Boolean(root.children && root.children.length > 0);
                      const isActive = activeLevel1Id === root.id;
                      return (
                        <button
                          key={root.id}
                          type="button"
                          onClick={() => {
                            if (!hasChildren) {
                              commitSelection(root, root.name);
                              return;
                            }
                            setActiveLevel1Id(root.id);
                            setActiveLevel2Id('');
                          }}
                          className={`w-full text-left px-3.5 py-2.5 text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
                            isActive
                              ? 'bg-[#1a237e] text-white'
                              : 'text-slate-700 hover:bg-indigo-50 hover:text-[#1a237e]'
                          }`}
                        >
                          <span className="truncate">{root.name}</span>
                          {hasChildren && <span className="opacity-75">›</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Columna Nivel 2 */}
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col max-h-64">
                  <div className="px-3.5 py-2 bg-slate-100 border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-600">
                    2. Subcategoría
                  </div>
                  <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
                    {!activeLevel1Node ? (
                      <div className="p-4 text-xs text-slate-400 font-medium text-center">
                        Elegí una categoría principal
                      </div>
                    ) : level2Nodes.length === 0 ? (
                      <div className="p-4 text-xs text-slate-400 font-medium text-center">
                        Sin subcategorías
                      </div>
                    ) : (
                      level2Nodes.map((sub) => {
                        const hasChildren = Boolean(sub.children && sub.children.length > 0);
                        const isActive = activeLevel2Id === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => {
                              if (!hasChildren) {
                                commitSelection(sub, `${activeLevel1Node.name} › ${sub.name}`);
                                return;
                              }
                              setActiveLevel2Id(sub.id);
                            }}
                            className={`w-full text-left px-3.5 py-2.5 text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
                              isActive
                                ? 'bg-[#1a237e] text-white'
                                : 'text-slate-700 hover:bg-indigo-50 hover:text-[#1a237e]'
                            }`}
                          >
                            <span className="truncate">{sub.name}</span>
                            {hasChildren && <span className="opacity-75">›</span>}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Columna Nivel 3 */}
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col max-h-64">
                  <div className="px-3.5 py-2 bg-slate-100 border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-600">
                    3. Tipo Específico
                  </div>
                  <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
                    {!activeLevel2Node ? (
                      <div className="p-4 text-xs text-slate-400 font-medium text-center">
                        Elegí una subcategoría
                      </div>
                    ) : level3Nodes.length === 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          commitSelection(
                            activeLevel2Node,
                            `${activeLevel1Node?.name} › ${activeLevel2Node.name}`
                          )
                        }
                        className="w-full p-4 text-xs font-black text-[#1a237e] hover:bg-indigo-50 text-center"
                      >
                        Seleccionar &quot;{activeLevel2Node.name}&quot;
                      </button>
                    ) : (
                      level3Nodes.map((leaf) => {
                        const isSelected = categoryId === leaf.id;
                        const fullLabel = `${activeLevel1Node?.name} › ${activeLevel2Node.name} › ${leaf.name}`;
                        return (
                          <button
                            key={leaf.id}
                            type="button"
                            onClick={() => commitSelection(leaf, fullLabel)}
                            className={`w-full text-left px-3.5 py-2.5 text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
                              isSelected
                                ? 'bg-emerald-600 text-white'
                                : 'text-slate-700 hover:bg-indigo-50 hover:text-[#1a237e]'
                            }`}
                          >
                            <span className="truncate">{leaf.name}</span>
                            {isSelected && <span>✓</span>}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Campo condicional para sugerir categoría específica */}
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
            placeholder="Ej: Miel de Yateí, Clases de Yoga, Monopatín eléctrico..."
          />
          <p className="text-xs text-gray-500 mt-2 font-medium">
            Esto nos ayuda a sumar la categoría exacta al árbol maestro de Mission Vende.
          </p>
        </div>
      )}
    </div>
  );
}