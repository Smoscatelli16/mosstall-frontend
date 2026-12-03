// app/page.tsx
import { Metadata } from 'next';
import Link from 'next/link';
import ProductCard from '../components/ProductCard';
import StorefrontFilters, { MatchedSearchCategory } from '../components/StorefrontFilters';
import CategoriesDropdown from '../components/CategoriesDropdown';
import HeroCarousel from '../components/HeroCarousel';
import SearchTracker from '@/components/SearchTracker';
import {
  CategoryNode,
  ListingType,
  filterTreeByStoreType,
  findCategoryPath,
} from '../lib/categoryTree';

type SearchParams = Promise<{ [key: string]: string | undefined }>;

const resolveServerApiBase = (): string => {
  const raw = (
    process.env.NEXT_PUBLIC_API_URL || 'https://mosstall-desa-production.up.railway.app/api'
  )
    .trim()
    .replace(/\/$/, '');
  return raw.endsWith('/api') ? raw : `${raw}/api`;
};

const API_BASE_SERVER = resolveServerApiBase();

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const resolvedParams = await searchParams;
  const query = resolvedParams?.search?.trim();

  return {
    title: query ? `${query} en Mission Vende` : 'Mission Vende | Compra y Venta en Misiones',
    description:
      'Encuentra productos, servicios y vehículos en Posadas. El marketplace regional más seguro con fideicomiso.',
  };
}

async function getProductsData(resolvedParams: { [key: string]: string | undefined }) {
  const params = new URLSearchParams();
  Object.entries(resolvedParams).forEach(([key, value]) => {
    if (value) params.append(key, value);
  });

  try {
    const res = await fetch(`${API_BASE_SERVER}/products?${params.toString()}`, {
      cache: 'no-store',
    });
    if (!res.ok) {
      return { products: [], pagination: { currentPage: 1, totalPages: 1, totalItems: 0 } };
    }
    return await res.json();
  } catch {
    return { products: [], pagination: { currentPage: 1, totalPages: 1, totalItems: 0 } };
  }
}

async function getCategoryTree(): Promise<CategoryNode[]> {
  try {
    const res = await fetch(`${API_BASE_SERVER}/categories/tree`, {
      next: { revalidate: 120 },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

const buildUrl = (
  resolvedParams: { [key: string]: string | undefined },
  updates: Record<string, string | null>
) => {
  const params = new URLSearchParams();
  Object.entries(resolvedParams).forEach(([k, v]) => {
    if (v) params.set(k, v);
  });

  Object.entries(updates).forEach(([key, value]) => {
    if (value) params.set(key, value);
    else params.delete(key);
  });

  if (!('page' in updates)) {
    params.delete('page');
  }

  const qs = params.toString();
  return qs ? `/?${qs}` : '/';
};

const extractMatchedCategories = (products: any[]): MatchedSearchCategory[] => {
  const map = new Map<string, MatchedSearchCategory>();
  for (const prod of products) {
    const cat = prod?.category;
    if (!cat?.id || !cat?.name) continue;
    const existing = map.get(cat.id);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(cat.id, { id: cat.id, name: cat.name, count: 1 });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
};

export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const resolvedParams = await searchParams;

  const searchQuery = (resolvedParams.search || '').trim();
  const isSearchActive = Object.keys(resolvedParams).some(
    (key) => resolvedParams[key] !== undefined && resolvedParams[key] !== '' && key !== 'page'
  );
  const currentType = (resolvedParams.type || '') as ListingType | '';
  const currentCategoryId = resolvedParams.categoryId || '';
  const rawPage = Number(resolvedParams.page);
  const currentPage = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  const [productsData, categories] = await Promise.all([
    getProductsData(resolvedParams),
    getCategoryTree(),
  ]);

  const products = Array.isArray(productsData) ? productsData : productsData.products || [];
  const pagination = productsData.pagination || {
    currentPage: 1,
    totalPages: 1,
    totalItems: products.length,
  };

  const visibleRoots = filterTreeByStoreType(categories, currentType);
  const activePath = currentCategoryId ? findCategoryPath(categories, currentCategoryId) : [];
  const activeRootNode = activePath[0] || null;
  const activeCategoryNode = activePath[activePath.length - 1] || null;
  const activeLevel2Id = activePath[1]?.id || '';

  // Categorías reales presentes en los resultados actuales de la búsqueda
  const matchedCategories = searchQuery ? extractMatchedCategories(products) : [];

  // Sidebar en escritorio solo si hay subcategorías de la rama activa o subrubros reales de la búsqueda
  const sidebarSubcategories: CategoryNode[] = activeRootNode?.children || [];
  const showCategorySidebar = Boolean(currentCategoryId && sidebarSubcategories.length > 0);
  const showSearchRubroSidebar = Boolean(
    searchQuery && !currentCategoryId && matchedCategories.length > 1
  );
  const showScopedSidebar = showCategorySidebar || showSearchRubroSidebar;

  const mobilePills: CategoryNode[] = activeCategoryNode
    ? activeCategoryNode.children && activeCategoryNode.children.length > 0
      ? activeCategoryNode.children
      : activePath.length >= 2 && activePath[activePath.length - 2]?.children
        ? activePath[activePath.length - 2].children || []
        : []
    : [];

  const activeHeading = activeCategoryNode
    ? activeCategoryNode.name
    : searchQuery
      ? `Resultados para "${searchQuery}"`
      : isSearchActive
        ? 'Resultados filtrados'
        : 'Últimas publicaciones';

  const showReverseMarketCta = Boolean(searchQuery && pagination.totalItems < 3);

  return (
    <main className="min-h-screen bg-slate-50 font-sans">
      <SearchTracker searchParams={resolvedParams} resultsCount={pagination.totalItems} />

      {!isSearchActive && <HeroCarousel />}

      <StorefrontFilters categories={categories} matchedCategories={matchedCategories} />

      {/* Barra Secundaria: CategoriesDropdown fuera del overflow-x-auto y oculto durante búsquedas por texto */}
      <div className="bg-white border-b border-gray-200 sticky top-[116px] md:top-[120px] z-30 shadow-xs">
        <div className="container mx-auto px-4 py-2.5 flex items-center gap-2.5">
          {!searchQuery && (
            <>
              <CategoriesDropdown categories={visibleRoots} currentCategoryId={currentCategoryId} />
              <span className="h-5 w-px bg-slate-200 shrink-0" />
            </>
          )}

          <div className="flex gap-2.5 overflow-x-auto scrollbar-hide items-center flex-1">
            <Link
              href={buildUrl(resolvedParams, { type: null, categoryId: null })}
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-black transition-colors whitespace-nowrap ${
                !currentType && !currentCategoryId
                  ? 'bg-[#1a237e] text-white shadow-sm'
                  : 'bg-slate-100 text-gray-600 hover:bg-slate-200'
              }`}
            >
              Todo
            </Link>
            <Link
              href={buildUrl(resolvedParams, { type: 'PRODUCTO', categoryId: null })}
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-black transition-colors whitespace-nowrap ${
                currentType === 'PRODUCTO'
                  ? 'bg-[#1a237e] text-white shadow-sm'
                  : 'bg-slate-100 text-gray-600 hover:bg-slate-200'
              }`}
            >
              📦 Productos Físicos
            </Link>
            <Link
              href={buildUrl(resolvedParams, { type: 'SERVICIO', categoryId: null })}
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-black transition-colors whitespace-nowrap ${
                currentType === 'SERVICIO'
                  ? 'bg-[#1a237e] text-white shadow-sm'
                  : 'bg-slate-100 text-gray-600 hover:bg-slate-200'
              }`}
            >
              🛠️ Servicios Profesionales
            </Link>
            <Link
              href={buildUrl(resolvedParams, { type: 'INFOPRODUCTO', categoryId: null })}
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-black transition-colors whitespace-nowrap ${
                currentType === 'INFOPRODUCTO'
                  ? 'bg-[#1a237e] text-white shadow-sm'
                  : 'bg-slate-100 text-gray-600 hover:bg-slate-200'
              }`}
            >
              📂 Infoproductos Digitales
            </Link>
          </div>
        </div>
      </div>

      {/* Píldoras Táctiles de Subcategorías en Móvil */}
      {mobilePills.length > 0 && (
        <div className="lg:hidden bg-slate-50 border-b border-slate-200/80">
          <div className="container mx-auto px-4 py-2.5 flex gap-2 overflow-x-auto scrollbar-hide items-center">
            {activePath.length > 0 && (
              <Link
                href={buildUrl(resolvedParams, {
                  categoryId: activePath.length > 1 ? activePath[activePath.length - 2].id : null,
                })}
                className="px-3 py-1.5 rounded-full text-xs font-black bg-white border border-slate-300 text-slate-700 whitespace-nowrap shrink-0"
              >
                ← Subir nivel
              </Link>
            )}
            {mobilePills.map((cat) => {
              const isSelected = cat.id === currentCategoryId;
              return (
                <Link
                  key={cat.id}
                  href={buildUrl(resolvedParams, { categoryId: cat.id })}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 border transition-colors ${
                    isSelected
                      ? 'bg-[#1a237e] text-white border-[#1a237e]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-[#1a237e]/40'
                  }`}
                >
                  {cat.name}
                </Link>
              );
            })}
          </div>
        </div>
      )}

      <div className="container mx-auto px-4 py-6 md:py-8 pb-20">
        {/* Breadcrumbs Navegables de Categoría */}
        {activePath.length > 0 && (
          <nav
            aria-label="Ruta de categoría"
            className="mb-5 flex items-center gap-1.5 text-xs font-semibold text-slate-500 overflow-x-auto whitespace-nowrap pb-1"
          >
            <Link
              href={buildUrl(resolvedParams, { categoryId: null })}
              className="hover:text-[#1a237e] transition-colors"
            >
              Inicio
            </Link>
            {activePath.map((crumb, idx) => {
              const isLast = idx === activePath.length - 1;
              return (
                <span key={crumb.id} className="inline-flex items-center gap-1.5">
                  <span className="text-slate-300">›</span>
                  {isLast ? (
                    <span className="text-[#1a237e] font-black">{crumb.name}</span>
                  ) : (
                    <Link
                      href={buildUrl(resolvedParams, { categoryId: crumb.id })}
                      className="hover:text-[#1a237e] transition-colors"
                    >
                      {crumb.name}
                    </Link>
                  )}
                </span>
              );
            })}
          </nav>
        )}

        <div
          className={
            showScopedSidebar
              ? 'grid grid-cols-1 lg:grid-cols-12 gap-7 items-start'
              : 'block'
          }
        >
          {/* Sidebar Contextual: solo subcategorías de la rama activa o subrubros reales de la búsqueda */}
          {showScopedSidebar && (
            <aside className="hidden lg:block lg:col-span-3 bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs sticky top-44 max-h-[calc(100vh-12rem)] overflow-y-auto">
              <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-slate-100">
                <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider truncate">
                  {showCategorySidebar && activeRootNode
                    ? activeRootNode.name
                    : 'Rubros en tu búsqueda'}
                </h2>
                <Link
                  href={buildUrl(resolvedParams, { categoryId: null })}
                  className="text-[11px] font-bold text-[#1a237e] hover:underline shrink-0"
                >
                  Limpiar
                </Link>
              </div>

              {showCategorySidebar ? (
                <ul className="space-y-1">
                  {sidebarSubcategories.map((sub) => {
                    const isSubActive = sub.id === currentCategoryId;
                    const isSubExpanded = sub.id === activeLevel2Id;

                    return (
                      <li key={sub.id}>
                        <Link
                          href={buildUrl(resolvedParams, { categoryId: sub.id })}
                          className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                            isSubActive
                              ? 'bg-[#1a237e] text-white'
                              : isSubExpanded
                                ? 'bg-indigo-50 text-[#1a237e]'
                                : 'text-slate-700 hover:bg-slate-50 hover:text-[#1a237e]'
                          }`}
                        >
                          <span className="truncate">{sub.name}</span>
                          {sub.children && sub.children.length > 0 && (
                            <span className="text-[10px] opacity-75">
                              {isSubExpanded ? '▾' : '›'}
                            </span>
                          )}
                        </Link>

                        {isSubExpanded && sub.children && sub.children.length > 0 && (
                          <ul className="mt-1 ml-3 pl-2.5 border-l border-indigo-200 space-y-0.5">
                            {sub.children.map((leaf) => {
                              const isLeafActive = leaf.id === currentCategoryId;
                              return (
                                <li key={leaf.id}>
                                  <Link
                                    href={buildUrl(resolvedParams, { categoryId: leaf.id })}
                                    className={`block px-2.5 py-1.5 rounded-lg text-[11px] transition-colors truncate ${
                                      isLeafActive
                                        ? 'bg-emerald-600 text-white font-black'
                                        : 'text-slate-600 hover:text-[#1a237e] hover:bg-indigo-50/50 font-medium'
                                    }`}
                                  >
                                    {leaf.name}
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <ul className="space-y-1">
                  {matchedCategories.map((cat) => (
                    <li key={cat.id}>
                      <Link
                        href={buildUrl(resolvedParams, { categoryId: cat.id })}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-[#1a237e]"
                      >
                        <span className="truncate">{cat.name}</span>
                        <span className="text-[10px] font-black text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full shrink-0">
                          {cat.count}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </aside>
          )}

          {/* Grilla Principal de Publicaciones */}
          <section className={showScopedSidebar ? 'lg:col-span-9' : 'w-full'}>
            <div className="flex items-center justify-between gap-3 mb-6">
              <h1 className="text-2xl md:text-3xl text-gray-900 font-black tracking-tight">
                {activeHeading}
              </h1>
              {pagination.totalItems > 0 && (
                <span className="text-xs sm:text-sm font-bold text-gray-500 bg-white px-3 py-1 rounded-full border border-gray-200 shadow-xs shrink-0">
                  {pagination.totalItems} {pagination.totalItems === 1 ? 'resultado' : 'resultados'}
                </span>
              )}
            </div>

            {products.length === 0 ? (
              <div className="py-16 text-center bg-white rounded-3xl border border-gray-100 shadow-sm px-4">
                <p className="text-6xl mb-4">🔍</p>
                <p className="text-xl text-gray-900 font-bold">No encontramos publicaciones.</p>
                <p className="text-gray-500 mt-2 text-sm font-medium">
                  Intentá buscar con otras palabras o explorá otra categoría.
                </p>
                <Link
                  href="/"
                  className="mt-6 inline-block px-8 py-3 bg-[#1a237e] text-white rounded-xl hover:bg-[#121858] transition-transform hover:-translate-y-0.5 shadow-md font-black text-sm"
                >
                  Limpiar Filtros
                </Link>
              </div>
            ) : (
              <>
                <div
                  className={
                    showScopedSidebar
                      ? 'grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-5'
                      : 'grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-6'
                  }
                >
                  {products.map((product: any) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>

                {pagination.totalPages > 1 && (
                  <div className="flex items-center justify-center gap-2 mt-14">
                    {currentPage > 1 && (
                      <Link
                        href={buildUrl(resolvedParams, { page: String(currentPage - 1) })}
                        className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-gray-700 font-bold hover:bg-slate-50 transition-colors text-sm"
                      >
                        &larr; Anterior
                      </Link>
                    )}

                    <div className="flex gap-1 items-center bg-white border border-gray-200 rounded-xl p-1 shadow-xs">
                      {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map(
                        (pageNumber) => (
                          <Link
                            key={pageNumber}
                            href={buildUrl(resolvedParams, { page: String(pageNumber) })}
                            className={`w-10 h-10 flex items-center justify-center rounded-lg text-sm font-black transition-colors ${
                              pageNumber === currentPage
                                ? 'bg-[#1a237e] text-white'
                                : 'text-gray-600 hover:bg-slate-100'
                            }`}
                          >
                            {pageNumber}
                          </Link>
                        )
                      )}
                    </div>

                    {currentPage < pagination.totalPages && (
                      <Link
                        href={buildUrl(resolvedParams, { page: String(currentPage + 1) })}
                        className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-gray-700 font-bold hover:bg-slate-50 transition-colors text-sm"
                      >
                        Siguiente &rarr;
                      </Link>
                    )}
                  </div>
                )}
              </>
            )}

            {showReverseMarketCta && (
              <div className="mt-8 rounded-3xl bg-gradient-to-r from-purple-900 via-[#1a237e] to-indigo-900 p-6 md:p-7 text-white shadow-md border border-purple-400/20 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="inline-block text-[10px] font-black uppercase tracking-widest bg-white/15 px-2.5 py-0.5 rounded-full">
                    🔄 Mercado Inverso
                  </span>
                  <h2 className="text-lg sm:text-xl font-black tracking-tight">
                    ¿No encontraste exactamente &quot;{searchQuery}&quot;?
                  </h2>
                  <p className="text-xs sm:text-sm text-blue-100 font-medium">
                    Publicalo en el Mercado Inverso y dejá que los comercios de Misiones te pasen
                    su oferta.
                  </p>
                </div>

                <Link
                  href={`/se-busca?q=${encodeURIComponent(searchQuery)}`}
                  className="shrink-0 bg-white hover:bg-slate-100 text-[#1a237e] font-black px-5 py-3 rounded-xl text-xs sm:text-sm shadow-sm transition-transform hover:-translate-y-0.5"
                >
                  Pedirlo en Mercado Inverso →
                </Link>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}