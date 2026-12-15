// app/publicar/page.tsx
"use client";

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import CreateStoreForm from '../../components/CreateStoreForm';
import StoreAvatar from '../../components/StoreAvatar';
import ImageOrderUploader from '../../components/ImageOrderUploader';
import { useToast } from '../../components/ui/ToastProvider';
import { API_BASE, authFetch, fetchCurrentUserProfile, getAccessToken } from '../../lib/authSession';
import {
  CurrencyCode,
  formatCurrencyInput,
  formatProductPrice,
  getCurrencySymbol,
  parseCurrencyInput,
} from '../../lib/currency';
import {
  CategoryNode,
  DeliveryMode,
  ListingType,
  isClassifiedCategoryInTree,
  isVehicleCategoryInTree,
} from '../../lib/categoryTree';
import CategorySelector from './components/CategorySelector';
import VehicleSpecsSection from './components/VehicleSpecsSection';
import ProductVariantsEditor, { VariantDraft } from './components/ProductVariantsEditor';

type ProductCondition = 'NUEVO' | 'USADO';
type StoreType = 'PRODUCT_STORE' | 'SERVICE_PROFESSIONAL' | 'DIGITAL_CREATOR';

type Store = {
  id: string;
  name: string;
  type: StoreType;
  logoUrl?: string | null;
  isMerchantVerified?: boolean;
  productsCount?: number;
  preKycMaxListings?: number;
};

const DELIVERY_MODE_OPTIONS: Array<{
  value: DeliveryMode;
  title: string;
  subtitle: string;
  icon: string;
}> = [
  {
    value: 'BOTH',
    title: 'Envío con Neo Mandados y retiro en local',
    subtitle: 'El comprador elige entrega a domicilio o retiro.',
    icon: '🚚 + 🏪',
  },
  {
    value: 'DELIVERY_ONLY',
    title: 'Solo envío con Neo Mandados',
    subtitle: 'Despacho exclusivo por cadetería local.',
    icon: '🚚',
  },
  {
    value: 'PICKUP_ONLY',
    title: 'Solo retiro en local / punto de entrega',
    subtitle: 'Sin envío a domicilio; coordinación de retiro.',
    icon: '🏪',
  },
];

export default function PublishPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [backTarget, setBackTarget] = useState<{ href: string; label: string }>({
    href: '/',
    label: '← Volver al inicio',
  });

  const [hasCheckedStores, setHasCheckedStores] = useState(false);
  const [myStores, setMyStores] = useState<Store[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string>('');
  const [isCreatingStore, setIsCreatingStore] = useState(false);

  const [categories, setCategories] = useState<CategoryNode[]>([]);

  const [type, setType] = useState<ListingType>('PRODUCTO');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('ARS');
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>('BOTH');
  const [stock, setStock] = useState('1');
  const [variants, setVariants] = useState<VariantDraft[]>([]);

  const [images, setImages] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const [categoryId, setCategoryId] = useState('');
  const [selectedCategoryName, setSelectedCategoryName] = useState('');
  const [condition, setCondition] = useState<ProductCondition | ''>('');
  const [suggestedCategory, setSuggestedCategory] = useState('');

  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [mileage, setMileage] = useState('');

  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [categoryLoadError, setCategoryLoadError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const wantsNewStore =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('newStore') === '1';

    if (typeof document !== 'undefined' && document.referrer.includes('/dashboard')) {
      setBackTarget({ href: '/dashboard', label: '← Volver al panel' });
    }

    const initPublishAccess = async () => {
      const token = getAccessToken();
      if (!token) {
        router.replace('/login');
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

          if (data.length > 0 && !wantsNewStore) {
            setSelectedStoreId(data[0].id);
            autoSetListingType(data[0].type);
          } else {
            if (data.length > 0) {
              setSelectedStoreId(data[0].id);
              autoSetListingType(data[0].type);
            }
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
      if (store) {
        autoSetListingType(store.type);
        setCategoryId('');
        setSelectedCategoryName('');
        setSuggestedCategory('');
        setVariants([]);
      }
    }
  };

  const handleStoreCreated = (newStore: Store) => {
    setMyStores((prev) => [{ ...newStore, productsCount: 0 }, ...prev]);
    setSelectedStoreId(newStore.id);
    autoSetListingType(newStore.type);
    setIsCreatingStore(false);
  };

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await fetch(`${API_BASE}/categories/tree`);
        if (res.ok) {
          const data = await res.json();
          setCategories(Array.isArray(data) ? data : []);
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

  const isVehicleCategory = useMemo(
    () => isVehicleCategoryInTree(categories, categoryId),
    [categories, categoryId]
  );

  const isClassifiedCategory = useMemo(
    () => isClassifiedCategoryInTree(categories, categoryId),
    [categories, categoryId]
  );

  const getTitlePlaceholder = () => {
    if (type === 'SERVICIO') return 'Ej: Servicio de Jardinería Profesional';
    if (type === 'INFOPRODUCTO') return 'Ej: Guía de Entrenamiento en Casa (PDF)';
    if (isVehicleCategory) return 'Ej: Fiat Cronos 1.3 Drive';
    return 'Ej: Samsung Galaxy S23 Ultra';
  };

  const showSuggestionInput =
    selectedCategoryName.toLowerCase().includes('otros') ||
    selectedCategoryName.toLowerCase().includes('especificar');
  const parsedPrice = parseCurrencyInput(priceInput);

  const activeStore = myStores.find((s) => s.id === selectedStoreId);
  const isStoreUnverified = Boolean(activeStore && activeStore.isMerchantVerified === false);
  const preKycLimit = activeStore?.preKycMaxListings || 20;
  const preKycCurrent = activeStore?.productsCount ?? 0;
  const isPreKycLimitReached = isStoreUnverified && preKycCurrent >= preKycLimit;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    if (!getAccessToken()) {
      toast.error('Debes iniciar sesión para publicar.');
      setIsSubmitting(false);
      return;
    }

    if (!selectedStoreId) {
      toast.warning('Seleccioná un Perfil Comercial / Tienda antes de publicar.');
      setIsSubmitting(false);
      return;
    }

    if (isPreKycLimitReached) {
      toast.warning(
        `Alcanzaste el tope de ${preKycLimit} publicaciones previas a la verificación KYC de esta tienda.`
      );
      setIsSubmitting(false);
      return;
    }

    if (!categoryId) {
      toast.warning('Seleccioná una categoría válida.');
      setIsSubmitting(false);
      return;
    }

    if (showSuggestionInput && !suggestedCategory.trim()) {
      toast.warning('Por favor especificá la categoría de tu publicación.');
      setIsSubmitting(false);
      return;
    }

    if (type === 'PRODUCTO' && parsedPrice <= 0) {
      toast.warning('Ingresá un precio válido mayor a 0.');
      setIsSubmitting(false);
      return;
    }

    const preparedVariants =
      type === 'PRODUCTO' && !isClassifiedCategory && variants.length > 0
        ? variants.map((v) => ({
            label: v.label.trim(),
            stock: parseInt(v.stock || '0', 10),
            price: v.price.trim() ? Number(v.price) : null,
            sku: v.sku.trim() || null,
          }))
        : undefined;

    if (preparedVariants) {
      const invalidVariant = preparedVariants.find(
        (v) => !v.label || !Number.isInteger(v.stock) || v.stock < 0
      );
      if (invalidVariant) {
        toast.warning('Revisá las variantes: cada opción debe tener etiqueta y stock válido.');
        setIsSubmitting(false);
        return;
      }
    }

    const numStock = parseInt(stock, 10);
    if (
      type === 'PRODUCTO' &&
      !isClassifiedCategory &&
      !preparedVariants &&
      (!stock || numStock < 1)
    ) {
      toast.warning('El stock disponible debe ser al menos 1.');
      setIsSubmitting(false);
      return;
    }

    const payload = {
      storeId: selectedStoreId,
      title,
      description,
      price: parsedPrice,
      currency,
      deliveryMode: type === 'PRODUCTO' && !isClassifiedCategory ? deliveryMode : 'BOTH',
      categoryId,
      type,
      stock: type === 'PRODUCTO' ? (isClassifiedCategory ? 1 : numStock) : 1,
      variants: preparedVariants,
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
        if (data.visibilityStatus === 'HIDDEN_UNTIL_KYC') {
          toast.success(
            '¡Publicación guardada en tu catálogo! Se mostrará al público apenas aprobemos tu tienda.'
          );
          router.replace('/dashboard');
        } else {
          toast.success('¡Publicación creada con éxito!');
          router.replace(`/product/${data.id}`);
        }
      } else {
        toast.error(
          data.message || data.error || 'No se pudo crear la publicación. Verificá los datos.'
        );
        setIsSubmitting(false);
      }
    } catch {
      toast.error('Error de conexión al crear la publicación.');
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

  return (
    <main className="min-h-screen bg-slate-50 text-gray-900 p-6 pb-20 font-sans">
      <div className="container mx-auto max-w-3xl">
        <Link
          href={backTarget.href}
          className="text-gray-500 hover:text-[#1a237e] mb-6 block w-fit font-bold transition-colors"
        >
          {backTarget.label}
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

            {isStoreUnverified && (
              <div className="mb-6 rounded-2xl bg-indigo-50/80 border border-indigo-200 p-4 text-xs text-slate-800 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-black text-[#1a237e]">
                    🛠️ Carga anticipada de catálogo ({preKycCurrent} de {preKycLimit} disponibles)
                  </p>
                  <span className="text-[10px] font-black uppercase bg-white border border-indigo-200 text-[#1a237e] px-2.5 py-0.5 rounded-full">
                    Oculta hasta verificar
                  </span>
                </div>
                <p className="text-slate-600 font-medium leading-relaxed">
                  Podés ir cargando tus productos desde ahora para dejar tu tienda lista. Por
                  seguridad de compradores y vendedores, tus publicaciones permanecerán ocultas al
                  público hasta que aprobemos la verificación de identidad de{' '}
                  <strong>{activeStore?.name}</strong>.
                </p>
              </div>
            )}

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
                  El tipo de publicación se autodefine según el perfil comercial que seleccionaste
                  arriba.
                </p>
              </div>

              <div className="space-y-3">
                <ImageOrderUploader
                  label={getMediaLabel()}
                  images={images}
                  onChange={setImages}
                  onUploadingChange={setIsUploading}
                  disabled={isSubmitting}
                />

                {/* Guía rápida de calidad visual (Task 68.4) */}
                <div className="rounded-2xl bg-slate-50 border border-slate-200/90 p-3.5 text-xs text-slate-600">
                  <p className="font-black text-slate-800 mb-1.5">
                    📸 Consejos para vender más rápido en Posadas:
                  </p>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-medium">
                    <li>• Usá fotos reales del producto con buena luz natural.</li>
                    <li>• Elegí un fondo limpio y encuadrá el artículo completo.</li>
                    <li>• Evitá capturas de pantalla o imágenes con textos recortados.</li>
                    <li>• Subí al menos 2 ángulos (frente y detalle/etiqueta).</li>
                  </ul>
                </div>
              </div>

              <CategorySelector
                categories={categories}
                type={type}
                categoryId={categoryId}
                selectedCategoryName={selectedCategoryName}
                suggestedCategory={suggestedCategory}
                isLoading={isLoadingCategories}
                loadError={categoryLoadError}
                onSelectCategory={(id, name) => {
                  setCategoryId(id);
                  setSelectedCategoryName(name);
                }}
                onSuggestedCategoryChange={setSuggestedCategory}
                onLoadFallbackError={(msg) => toast.error(msg)}
              />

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

                  {!isClassifiedCategory && variants.length === 0 && (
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
                  )}
                </div>
              )}

              {type === 'PRODUCTO' && !isClassifiedCategory && (
                <ProductVariantsEditor variants={variants} onChange={setVariants} />
              )}

              {type === 'PRODUCTO' && !isClassifiedCategory && (
                <div>
                  <label className="mb-2.5 block text-sm font-bold text-gray-700 uppercase tracking-wide">
                    Modalidad de Entrega
                  </label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {DELIVERY_MODE_OPTIONS.map((option) => {
                      const isSelected = deliveryMode === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setDeliveryMode(option.value)}
                          className={`text-left p-4 rounded-2xl border-2 transition-all ${
                            isSelected
                              ? 'border-[#1a237e] bg-indigo-50/70 shadow-xs'
                              : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
                          }`}
                        >
                          <span className="text-base block mb-1">{option.icon}</span>
                          <p className="text-xs font-black text-slate-900 leading-snug">
                            {option.title}
                          </p>
                          <p className="text-[11px] text-slate-500 font-medium mt-1 leading-relaxed">
                            {option.subtitle}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {isClassifiedCategory && (
                <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 text-xs text-slate-700 font-medium flex items-start gap-2.5">
                  <span className="text-base leading-none mt-0.5">💬</span>
                  <p>
                    <strong>Modo Clasificados activo:</strong> esta publicación se mostrará con{' '}
                    <strong>contacto directo por WhatsApp</strong> con tu teléfono comercial, sin
                    envío por Neo Mandados ni bloqueo de stock.
                  </p>
                </div>
              )}

              {isVehicleCategory && (
                <VehicleSpecsSection
                  brand={brand}
                  model={model}
                  year={year}
                  mileage={mileage}
                  onBrandChange={setBrand}
                  onModelChange={setModel}
                  onYearChange={setYear}
                  onMileageChange={setMileage}
                />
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

                  {parsedPrice > 0 && currency === 'ARS' && !isClassifiedCategory && (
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

                  {currency === 'USD' && !isClassifiedCategory && (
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
                disabled={isSubmitting || isUploading || isPreKycLimitReached}
                className="w-full bg-[#1a237e] hover:bg-[#121858] text-white font-black py-4 rounded-xl shadow-lg disabled:opacity-50 transition-transform hover:-translate-y-0.5 mt-6 text-lg"
              >
                {isSubmitting
                  ? 'Procesando...'
                  : isStoreUnverified
                    ? 'Guardar en Catálogo (Pendiente de Verificación)'
                    : 'Publicar Ahora'}
              </button>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}