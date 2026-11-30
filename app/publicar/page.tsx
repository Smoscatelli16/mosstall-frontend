// app/publicar/page.tsx
"use client";

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import CreateStoreForm from '../../components/CreateStoreForm';
import StoreAvatar from '../../components/StoreAvatar';
import ImageOrderUploader from '../../components/ImageOrderUploader';
import { API_BASE, authFetch, fetchCurrentUserProfile, getAccessToken } from '../../lib/authSession';
import {
  CurrencyCode,
  formatCurrencyInput,
  formatProductPrice,
  getCurrencySymbol,
  parseCurrencyInput,
} from '../../lib/currency';

type Category = {
  id: string;
  name: string;
  slug: string;
  children?: Category[];
};

type ListingType = 'PRODUCTO' | 'SERVICIO' | 'INFOPRODUCTO';
type ProductCondition = 'NUEVO' | 'USADO';
type StoreType = 'PRODUCT_STORE' | 'SERVICE_PROFESSIONAL' | 'DIGITAL_CREATOR';

type Store = {
  id: string;
  name: string;
  type: StoreType;
  logoUrl?: string | null;
};

export default function PublishPage() {
  const router = useRouter();

  const [hasCheckedStores, setHasCheckedStores] = useState(false);
  const [myStores, setMyStores] = useState<Store[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string>('');
  const [isCreatingStore, setIsCreatingStore] = useState(false);

  const [categories, setCategories] = useState<Category[]>([]);

  const [type, setType] = useState<ListingType>('PRODUCTO');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('ARS');
  const [stock, setStock] = useState('1');

  const [images, setImages] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const [categoryId, setCategoryId] = useState('');
  const [selectedCategoryName, setSelectedCategoryName] = useState('');
  const [condition, setCondition] = useState<ProductCondition | ''>('');

  const [suggestedCategory, setSuggestedCategory] = useState('');
  const [showSuggestionInput, setShowSuggestionInput] = useState(false);

  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [mileage, setMileage] = useState('');

  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [categoryLoadError, setCategoryLoadError] = useState(false);
  const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
  const [categorySearch, setCategorySearch] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const initPublishAccess = async () => {
      const token = getAccessToken();
      if (!token) {
        router.push('/login');
        return;
      }

      const me = await fetchCurrentUserProfile(true);
      if (me && me.isProfileComplete === false) {
        router.replace('/onboarding/profile?next=/publicar');
        return;
      }

      try {
        const res = await authFetch(`${API_BASE}/user/stores`);

        if (res.ok) {
          const data: Store[] = await res.json();
          setMyStores(data);

          if (data.length > 0) {
            setSelectedStoreId(data[0].id);
            autoSetListingType(data[0].type);
          } else {
            setIsCreatingStore(true);
          }
        } else {
          setIsCreatingStore(true);
        }
      } catch (error) {
        console.error('Error cargando tiendas', error);
        setIsCreatingStore(true);
      } finally {
        setHasCheckedStores(true);
      }
    };

    void initPublishAccess();
  }, [router]);

  const autoSetListingType = (sT: StoreType) => {
    if (sT === 'PRODUCT_STORE') setType('PRODUCTO');
    if (sT === 'SERVICE_PROFESSIONAL') setType('SERVICIO');
    if (sT === 'DIGITAL_CREATOR') setType('INFOPRODUCTO');
  };

  const handleStoreChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === 'NEW') {
      setIsCreatingStore(true);
    } else {
      setIsCreatingStore(false);
      setSelectedStoreId(val);
      const store = myStores.find((s) => s.id === val);
      if (store) autoSetListingType(store.type);
    }
  };

  const handleStoreCreated = (newStore: Store) => {
    setMyStores((prev) => [...prev, newStore]);
    setSelectedStoreId(newStore.id);
    autoSetListingType(newStore.type);
    setIsCreatingStore(false);
  };

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await fetch(`${API_BASE}/categories`);
        if (res.ok) {
          const data = await res.json();
          setCategories(data);
        } else {
          setCategoryLoadError(true);
        }
      } catch {
        setCategoryLoadError(true);
      } finally {
        setIsLoadingCategories(false);
      }
    };
    void fetchCategories();
  }, []);

  const getMediaLabel = () => {
    if (type === 'SERVICIO') return 'Imágenes del Servicio';
    if (type === 'INFOPRODUCTO') return 'Portada del Infoproducto';
    return 'Fotos del Producto';
  };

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

  const isVehicleCategory = useMemo(() => {
    if (!categoryId) return false;
    const flat = categories.flatMap((c) => (c.children ? [c, ...c.children] : [c]));
    const cat = flat.find((c) => c.id === categoryId);
    if (!cat) return false;
    return (
      cat.slug.includes('vehiculo') ||
      cat.slug.includes('autos') ||
      cat.slug.includes('motos') ||
      cat.slug.includes('rodados')
    );
  }, [categoryId, categories]);

  const getTitlePlaceholder = () => {
    if (type === 'SERVICIO') return 'Ej: Servicio de Jardinería Profesional';
    if (type === 'INFOPRODUCTO') return 'Ej: Guía de Entrenamiento en Casa (PDF)';
    if (isVehicleCategory) return 'Ej: Fiat Cronos 1.3 Drive';
    return 'Ej: Samsung Galaxy S23 Ultra';
  };

  useEffect(() => {
    if (selectedCategoryName.toLowerCase().includes('otros')) {
      setShowSuggestionInput(true);
    } else {
      setShowSuggestionInput(false);
      setSuggestedCategory('');
    }
  }, [selectedCategoryName]);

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
      setCategoryId(target.id);
      setSelectedCategoryName('Otros (Especificar)');
      setCategorySearch('Otros (Especificar)');
      setIsCategoryDropdownOpen(false);
      setShowSuggestionInput(true);
    } else {
      alert('Error de conexión: No se pudo cargar el listado maestro de categorías.');
    }
  };

  const parsedPrice = parseCurrencyInput(priceInput);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setIsSubmitting(true);

    if (!getAccessToken()) {
      setMessage('Error: Debes iniciar sesión.');
      setIsSubmitting(false);
      return;
    }

    if (!selectedStoreId) {
      setMessage('Error: Debes seleccionar un Perfil Comercial/Tienda.');
      setIsSubmitting(false);
      return;
    }

    if (!categoryId) {
      setMessage('Error: Selecciona una categoría válida.');
      setIsSubmitting(false);
      return;
    }

    if (showSuggestionInput && !suggestedCategory.trim()) {
      setMessage('Error: Por favor especifica la categoría.');
      setIsSubmitting(false);
      return;
    }

    if (type === 'PRODUCTO' && parsedPrice <= 0) {
      setMessage('Error: Ingresá un precio válido.');
      setIsSubmitting(false);
      return;
    }

    const numStock = parseInt(stock, 10);
    if (type === 'PRODUCTO' && (!stock || numStock < 1)) {
      setMessage('Error: El stock debe ser al menos 1.');
      setIsSubmitting(false);
      return;
    }

    const payload = {
      storeId: selectedStoreId,
      title,
      description,
      price: parsedPrice,
      currency,
      categoryId,
      type,
      stock: type === 'PRODUCTO' ? numStock : 1,
      images,
      condition: type === 'PRODUCTO' && condition ? condition : null,
      brand: isVehicleCategory ? brand : null,
      model: isVehicleCategory ? model : null,
      year: isVehicleCategory && year ? parseInt(year, 10) : null,
      mileage: isVehicleCategory && mileage ? parseInt(mileage, 10) : null,
      suggestedCategory: showSuggestionInput ? suggestedCategory : null,
    };

    try {
      const response = await authFetch(`${API_BASE}/products`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (response.ok) {
        setMessage('¡Publicación creada! Redirigiendo...');
        setTimeout(() => router.push(`/product/${data.id}`), 1200);
      } else {
        setMessage(`Error: ${data.error || 'Verifica los datos'}`);
        setIsSubmitting(false);
      }
    } catch {
      setMessage('Error de conexión.');
      setIsSubmitting(false);
    }
  };

  if (!hasCheckedStores) {
    return (
      <main className="min-h-screen bg-slate-50 text-[#1a237e] p-6 pb-20 flex items-center justify-center font-sans">
        <div className="text-2xl animate-pulse font-bold">⏳ Preparando tu perfil comercial...</div>
      </main>
    );
  }

  const activeStore = myStores.find((s) => s.id === selectedStoreId);

  return (
    <main className="min-h-screen bg-slate-50 text-gray-900 p-6 pb-20 font-sans">
      <div className="container mx-auto max-w-3xl">
        <Link
          href="/dashboard"
          className="text-gray-500 hover:text-[#1a237e] mb-6 block w-fit font-bold transition-colors"
        >
          &larr; Volver al panel
        </Link>

        {isCreatingStore ? (
          <CreateStoreForm
            onSuccess={handleStoreCreated}
            canCancel={myStores.length > 0}
            onCancel={() => setIsCreatingStore(false)}
          />
        ) : (
          <div className="rounded-3xl bg-white p-6 md:p-10 shadow-sm border border-gray-100">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
              <h1 className="text-3xl font-black text-gray-900 tracking-tight">Crear Publicación</h1>
              <div className="bg-purple-50 border border-purple-100 rounded-xl px-3.5 py-2 flex items-center gap-2.5 w-full md:w-auto overflow-hidden">
                {activeStore && (
                  <StoreAvatar
                    logoUrl={activeStore.logoUrl}
                    name={activeStore.name}
                    size="xs"
                    shape="rounded"
                  />
                )}
                <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 min-w-0 flex-1">
                  <span className="text-[11px] font-bold text-purple-800 uppercase shrink-0">
                    PERFIL:
                  </span>
                  <select
                    value={selectedStoreId}
                    onChange={handleStoreChange}
                    className="bg-transparent text-[#1a237e] font-black text-sm outline-none cursor-pointer w-full max-w-full truncate"
                  >
                    {myStores.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} (
                        {s.type === 'PRODUCT_STORE'
                          ? 'Productos'
                          : s.type === 'SERVICE_PROFESSIONAL'
                            ? 'Servicios'
                            : 'Digital'}
                        )
                      </option>
                    ))}
                    <option value="NEW" className="text-purple-600 bg-purple-50 font-bold">
                      + Crear Nuevo Perfil
                    </option>
                  </select>
                </div>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-8">
              <div>
                <label className="mb-3 block text-sm font-bold text-gray-700 uppercase tracking-wide">
                  ¿Qué vas a publicar en este perfil?
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 opacity-70 pointer-events-none">
                  {(['PRODUCTO', 'SERVICIO', 'INFOPRODUCTO'] as ListingType[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={`rounded-xl border px-4 py-4 text-sm font-black transition-all shadow-sm ${
                        type === t
                          ? 'border-[#1a237e] bg-[#1a237e]/5 text-[#1a237e] ring-2 ring-[#1a237e]'
                          : 'border-gray-200 bg-slate-50 text-gray-400'
                      }`}
                    >
                      {t === 'PRODUCTO' && '📦 Producto Físico'}
                      {t === 'SERVICIO' && '🛠️ Servicio'}
                      {t === 'INFOPRODUCTO' && '📂 Infoproducto'}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-gray-400 mt-2 font-medium">
                  El tipo de publicación se autodefine según el perfil comercial que seleccionaste arriba.
                </p>
              </div>

              {/* Grilla interactiva con Drag & Drop + Controles Mobile + Portada (Task 61C.2) */}
              <ImageOrderUploader
                label={getMediaLabel()}
                images={images}
                onChange={setImages}
                onUploadingChange={setIsUploading}
                disabled={isSubmitting}
              />

              <div className="relative">
                <label className="mb-2 block text-sm font-bold text-gray-700 uppercase tracking-wide">
                  Categoría
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder={
                      isLoadingCategories
                        ? 'Cargando...'
                        : `Buscar en ${type === 'PRODUCTO' ? 'Productos' : type === 'SERVICIO' ? 'Servicios' : 'Infoproductos'}...`
                    }
                    value={isCategoryDropdownOpen ? categorySearch : selectedCategoryName}
                    onClick={() => !isLoadingCategories && setIsCategoryDropdownOpen(true)}
                    onChange={(e) => {
                      setCategorySearch(e.target.value);
                      setIsCategoryDropdownOpen(true);
                      if (e.target.value === '') {
                        setCategoryId('');
                        setSelectedCategoryName('');
                      }
                    }}
                    onFocus={() => {
                      setCategorySearch('');
                      setIsCategoryDropdownOpen(true);
                    }}
                    disabled={isLoadingCategories}
                    className={`w-full rounded-xl border p-3.5 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#1a237e] transition-all ${
                      categoryId
                        ? 'bg-blue-50 border-[#1a237e]/40 shadow-inner'
                        : 'bg-slate-50 border-gray-200'
                    } ${isLoadingCategories ? 'opacity-50 cursor-not-allowed' : ''}`}
                  />
                  <div className="absolute right-4 top-4 pointer-events-none text-gray-400 font-bold text-xs">
                    ▼
                  </div>
                  {categoryId && (
                    <span className="absolute right-9 top-3.5 text-green-600 font-bold text-lg">
                      ✓
                    </span>
                  )}
                </div>

                {categoryLoadError && (
                  <p className="text-[#d50000] text-xs mt-2 font-bold">Error cargando categorías.</p>
                )}

                {isCategoryDropdownOpen && !isLoadingCategories && (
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
                                setCategoryId(child.id);
                                setSelectedCategoryName(child.name);
                                setCategorySearch(child.name);
                                setIsCategoryDropdownOpen(false);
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
                          Seleccionar &quot;Otros{' '}
                          {type === 'PRODUCTO' ? 'Productos' : type === 'SERVICIO' ? 'Servicios' : ''}&quot;
                        </button>
                      </div>
                    )}
                  </div>
                )}
                {isCategoryDropdownOpen && (
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsCategoryDropdownOpen(false)}
                  />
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
                    onChange={(e) => setSuggestedCategory(e.target.value)}
                    className="w-full p-3.5 bg-white border border-gray-200 rounded-xl text-gray-900 font-medium focus:border-[#1a237e] focus:ring-2 focus:ring-[#1a237e] outline-none transition-all shadow-sm"
                    placeholder="Ej: Miel de Yateí, Clases de Yoga, Monopatín..."
                  />
                  <p className="text-xs text-gray-500 mt-2 font-medium">
                    Esto nos ayuda a crear la categoría correcta en el futuro.
                  </p>
                </div>
              )}

              {type === 'PRODUCTO' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="mb-2 block text-sm font-bold text-gray-700 uppercase tracking-wide">
                      Condición
                    </label>
                    <div className="flex gap-4">
                      {(['NUEVO', 'USADO'] as ProductCondition[]).map((cond) => (
                        <label
                          key={cond}
                          className={`flex items-center gap-2 cursor-pointer px-4 py-3.5 rounded-xl border transition-all w-full justify-center shadow-sm active:scale-[0.98] ${
                            condition === cond
                              ? 'bg-blue-50 border-[#1a237e]/50 ring-1 ring-[#1a237e]/50'
                              : 'bg-slate-50 border-gray-200 hover:bg-gray-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name="condition"
                            value={cond}
                            checked={condition === cond}
                            onChange={(e) => setCondition(e.target.value as ProductCondition)}
                            className="text-[#1a237e] focus:ring-[#1a237e]"
                          />
                          <span className="capitalize font-bold text-gray-800">
                            {cond.toLowerCase()}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-bold text-gray-700 uppercase tracking-wide">
                      Stock Disponible
                    </label>
                    <input
                      type="number"
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      min="1"
                      className="w-full rounded-xl border border-gray-200 bg-slate-50 p-3.5 text-gray-900 font-medium focus:border-[#1a237e] focus:ring-2 focus:ring-[#1a237e] transition-all outline-none"
                      placeholder="Cantidad"
                    />
                  </div>
                </div>
              )}

              {isVehicleCategory && (
                <div className="bg-slate-50 p-5 rounded-xl border border-gray-200 animate-fade-in shadow-inner">
                  <h3 className="text-[#1a237e] font-black mb-4 text-sm uppercase tracking-wider">
                    Detalles del Vehículo
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1 block">
                        Marca
                      </label>
                      <input
                        type="text"
                        placeholder="Ej: Toyota"
                        value={brand}
                        onChange={(e) => setBrand(e.target.value)}
                        className="w-full rounded-lg bg-white border border-gray-200 p-3 text-gray-900 font-medium focus:ring-2 focus:ring-[#1a237e] outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1 block">
                        Modelo
                      </label>
                      <input
                        type="text"
                        placeholder="Ej: Corolla"
                        value={model}
                        onChange={(e) => setModel(e.target.value)}
                        className="w-full rounded-lg bg-white border border-gray-200 p-3 text-gray-900 font-medium focus:ring-2 focus:ring-[#1a237e] outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1 block">
                        Año
                      </label>
                      <input
                        type="number"
                        placeholder="Ej: 2020"
                        value={year}
                        onChange={(e) => setYear(e.target.value)}
                        className="w-full rounded-lg bg-white border border-gray-200 p-3 text-gray-900 font-medium focus:ring-2 focus:ring-[#1a237e] outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1 block">
                        Kilómetros
                      </label>
                      <input
                        type="number"
                        placeholder="Ej: 45000"
                        value={mileage}
                        onChange={(e) => setMileage(e.target.value)}
                        className="w-full rounded-lg bg-white border border-gray-200 p-3 text-gray-900 font-medium focus:ring-2 focus:ring-[#1a237e] outline-none transition-all"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-5">
                <div>
                  <label className="mb-2 block text-sm font-bold text-gray-700 uppercase tracking-wide">
                    Título
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-xl border border-gray-200 bg-slate-50 p-3.5 text-gray-900 font-medium focus:border-[#1a237e] focus:ring-2 focus:ring-[#1a237e] outline-none transition-all"
                    placeholder={getTitlePlaceholder()}
                    required
                  />
                </div>

                {/* Precio formateado con separador de miles + Selector ARS / USD (Task 61C.1) */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <label className="block text-sm font-bold text-gray-700 uppercase tracking-wide">
                      Precio y Moneda
                    </label>
                    <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
                      <button
                        type="button"
                        onClick={() => setCurrency('ARS')}
                        className={`px-3 py-1 rounded-lg text-xs font-black transition-all ${
                          currency === 'ARS'
                            ? 'bg-[#1a237e] text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        ARS ($)
                      </button>
                      <button
                        type="button"
                        onClick={() => setCurrency('USD')}
                        className={`px-3 py-1 rounded-lg text-xs font-black transition-all ${
                          currency === 'USD'
                            ? 'bg-emerald-700 text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        USD (U$S)
                      </button>
                    </div>
                  </div>

                  <div className="flex items-stretch rounded-xl">
                    <span className="inline-flex items-center justify-center px-4 rounded-l-xl border border-r-0 border-gray-200 bg-slate-100 text-[#1a237e] font-black text-base select-none shrink-0">
                      {getCurrencySymbol(currency)}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={priceInput}
                      onChange={(e) => setPriceInput(formatCurrencyInput(e.target.value))}
                      className="w-full rounded-r-xl border border-gray-200 bg-slate-50 p-3.5 text-gray-900 font-black text-lg focus:border-[#1a237e] focus:ring-2 focus:ring-[#1a237e] outline-none transition-all"
                      placeholder={type === 'PRODUCTO' ? '1.800.000' : '0 (Opcional)'}
                      required={type === 'PRODUCTO'}
                    />
                  </div>

                  {parsedPrice > 0 && currency === 'ARS' && (
                    <div className="mt-3 p-3 bg-green-50 rounded-lg border border-green-100 flex items-center gap-2">
                      <span className="text-xl">💰</span>
                      <p className="text-sm text-green-800 font-medium">
                        Recibirás limpio:{' '}
                        <span className="font-black">
                          {formatProductPrice(parsedPrice * 0.95, 'ARS')}
                        </span>
                        <span className="block text-xs text-green-600/80">
                          (Descuento del 5% de tarifa de plataforma)
                        </span>
                      </p>
                    </div>
                  )}

                  {currency === 'USD' && (
                    <div className="mt-3 p-3 bg-emerald-50 rounded-lg border border-emerald-200 text-xs text-emerald-900 font-medium">
                      💵 Las publicaciones en <strong>Dólares (U$S)</strong> habilitan el flujo de{' '}
                      <strong>acuerdo directo con el comprador</strong> en el checkout, evitando
                      errores cambiarios con tarjetas en pesos.
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-gray-700 uppercase tracking-wide">
                    Descripción
                  </label>
                  <textarea
                    rows={5}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full rounded-xl border border-gray-200 bg-slate-50 p-3.5 text-gray-900 font-medium focus:border-[#1a237e] focus:ring-2 focus:ring-[#1a237e] outline-none transition-all resize-none"
                    placeholder="Explica los detalles, beneficios y características..."
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || isUploading}
                className="w-full bg-[#1a237e] hover:bg-[#121858] text-white font-black py-4 rounded-xl shadow-lg disabled:opacity-50 transition-transform hover:-translate-y-0.5 mt-6 text-lg"
              >
                {isSubmitting ? 'Procesando...' : 'Publicar Ahora'}
              </button>
            </form>

            {message && (
              <div
                className={`mt-6 p-4 rounded-xl text-center text-sm font-bold ${
                  message.includes('Error')
                    ? 'bg-red-50 text-[#d50000] border border-red-200'
                    : 'bg-green-50 text-green-700 border border-green-200'
                }`}
              >
                {message}
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}