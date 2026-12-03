// components/CategoriesDropdown.tsx
"use client";

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { CategoryNode } from '../lib/categoryTree';

interface CategoriesDropdownProps {
  categories: CategoryNode[];
  currentCategoryId?: string;
}

export default function CategoriesDropdown({
  categories,
  currentCategoryId,
}: CategoriesDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [hoveredRootId, setHoveredRootId] = useState<string>('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (!categories.length) return null;

  const activeRoot =
    categories.find((c) => c.id === hoveredRootId) || categories[0] || null;

  return (
    <div
      ref={containerRef}
      className="relative shrink-0"
      onMouseLeave={() => setIsOpen(false)}
    >
      <button
        type="button"
        onClick={() => {
          setIsOpen((prev) => !prev);
          if (!hoveredRootId && categories[0]) {
            setHoveredRootId(categories[0].id);
          }
        }}
        onMouseEnter={() => {
          if (!hoveredRootId && categories[0]) {
            setHoveredRootId(categories[0].id);
          }
        }}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-black transition-colors whitespace-nowrap ${
          isOpen || currentCategoryId
            ? 'bg-[#1a237e]/10 text-[#1a237e] border border-[#1a237e]/30'
            : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-transparent'
        }`}
      >
        <span>Categorías</span>
        <span
          className={`text-[10px] transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
        >
          ▾
        </span>
      </button>

      {isOpen && (
        <div className="fixed sm:absolute left-4 right-4 sm:left-0 sm:right-auto mt-2 sm:w-[580px] md:w-[660px] bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-[60] animate-in fade-in zoom-in-95 duration-150">
          <div className="grid grid-cols-1 sm:grid-cols-12 max-h-[72vh] sm:max-h-[420px]">
            {/* Columna Izquierda: Nivel 1 */}
            <div className="sm:col-span-5 bg-slate-900 text-white py-2 overflow-y-auto">
              <p className="px-4 py-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400">
                Rubros principales
              </p>
              {categories.map((root) => {
                const isSelected = activeRoot?.id === root.id;
                return (
                  <div
                    key={root.id}
                    onMouseEnter={() => setHoveredRootId(root.id)}
                    className={`flex items-center justify-between px-4 py-2.5 text-xs font-bold transition-colors ${
                      isSelected
                        ? 'bg-[#1a237e] text-white'
                        : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    <Link
                      href={`/?categoryId=${encodeURIComponent(root.id)}`}
                      onClick={() => setIsOpen(false)}
                      className="flex-1 truncate"
                    >
                      {root.name}
                    </Link>
                    {root.children && root.children.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setHoveredRootId(root.id)}
                        className="pl-2 text-slate-300 hover:text-white"
                        aria-label={`Ver subcategorías de ${root.name}`}
                      >
                        ›
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Columna Derecha: Nivel 2 de la categoría activa */}
            <div className="sm:col-span-7 bg-white p-4 overflow-y-auto">
              {activeRoot && (
                <>
                  <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-slate-100">
                    <Link
                      href={`/?categoryId=${encodeURIComponent(activeRoot.id)}`}
                      onClick={() => setIsOpen(false)}
                      className="text-sm font-black text-[#1a237e] hover:underline"
                    >
                      Ver todo en {activeRoot.name} →
                    </Link>
                  </div>

                  {activeRoot.children && activeRoot.children.length > 0 ? (
                    <div className="grid grid-cols-1 gap-2">
                      {activeRoot.children.map((sub) => (
                        <div
                          key={sub.id}
                          className="rounded-xl p-2.5 hover:bg-slate-50 border border-transparent hover:border-slate-200/80 transition-colors"
                        >
                          <Link
                            href={`/?categoryId=${encodeURIComponent(sub.id)}`}
                            onClick={() => setIsOpen(false)}
                            className="block text-xs font-black text-slate-900 hover:text-[#1a237e]"
                          >
                            {sub.name}
                          </Link>
                          {sub.children && sub.children.length > 0 && (
                            <div className="flex flex-wrap gap-x-2.5 gap-y-1 mt-1">
                              {sub.children.slice(0, 4).map((leaf) => (
                                <Link
                                  key={leaf.id}
                                  href={`/?categoryId=${encodeURIComponent(leaf.id)}`}
                                  onClick={() => setIsOpen(false)}
                                  className="text-[11px] font-medium text-slate-500 hover:text-[#1a237e]"
                                >
                                  {leaf.name}
                                </Link>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 font-medium py-6 text-center">
                      Explorá todas las publicaciones de este rubro.
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}