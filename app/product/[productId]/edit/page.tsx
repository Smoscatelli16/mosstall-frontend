// app/product/[productId]/edit/page.tsx
"use client";

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import ImageOrderUploader from '../../../../components/ImageOrderUploader';
import { useToast } from '../../../../components/ui/ToastProvider';
import { API_BASE, authFetch, getAccessToken, getStoredUser } from '../../../../lib/authSession';
import {
  CurrencyCode,
  formatCurrencyInput,
  formatProductPrice,
  getCurrencySymbol,
  parseCurrencyInput,
} from '../../../../lib/currency';
import {
  CategoryNode,
  DeliveryMode,
  ListingType,
  findCategoryPath,
  isClassifiedCategoryInTree,
  isVehicleCategoryInTree,
} from '../../../../lib/categoryTree';
import CategorySelector from '../../../publicar/components/CategorySelector';
import VehicleSpecsSection from '../../../publicar/components/VehicleSpecsSection';

type ProductCondition = 'NUEVO' | 'USADO';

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

export default function EditProductPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const productId = String(params?.productId || '');

  const [loading, setLoading] = useState(true);
  const [notAllowedError, setNotAllowedError] = useState<string | null>(null);
  const [categories, setCategories] = useState<CategoryNode[]>([]);
  const [categoryLoadError, setCategoryLoadError] = useState(false);

  const [type, setType] = useState<ListingType>('PRODUCTO');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('ARS');
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>('BOTH');
  const [stock, setStock] = useState('1');
  const [status, setStatus] = useState('DISPONIBLE');
  const [images, setImages] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const [categoryId, setCategoryId] = useState('');
  const [selectedCategoryName, setSelectedCategoryName] = useState('');
  const [suggestedCategory, setSuggestedCategory] = useState('');
  const [condition, setCondition] = useState<ProductCondition | ''>('');

  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [mileage, setMileage] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      const token = getAccessToken();
      if (!token) {
        router.replace('/login');
        return;
      }

      try {
        const [prodRes, catRes] = await Promise.all([
          fetch(`${API_BASE}/products/${productId}`),
          fetch(`${API_BASE}/categories/tree`),
        ]);

        let tree: CategoryNode[] = [];
        if (catRes.ok) {
          const catData = await catRes.json();
          tree = Array.isArray(catData) ? catData : [];
          setCategories(tree);
        } else {
          setCategoryLoadError(true);
        }

        if (!prodRes.ok) {
          setNotAllowedError('No pudimos encontrar la publicación solicitada.');
          return;
        }

        const prod = await prodRes.json();
        const storedUser = getStoredUser();
        const ownerId = prod.store?.owner?.id;
        if (storedUser?.id && ownerId && storedUser.id !== ownerId) {
          setNotAllowedError('No tenés permisos para editar esta publicación.');
          return;
        }

        setType(prod.type || 'PRODUCTO');
        setTitle(prod.title || '');
        setDescription(prod.description || '');
        setPriceInput(prod.price ? formatCurrencyInput(String(prod.price)) : '');
        setCurrency(prod.currency === 'USD' ? 'USD' : 'ARS');
        setDeliveryMode(
          prod.deliveryMode === 'DELIVERY_ONLY' || prod.deliveryMode === 'PICKUP_ONLY'
            ? prod.deliveryMode
            : 'BOTH'
        );
        setStock(String(prod.stock ?? 1));
        setStatus(prod.status || 'DISPONIBLE');
        setImages(Array.isArray(prod.images) ? prod.images : []);
        setCondition(prod.condition === 'NUEVO' || prod.condition === 'USADO' ? prod.condition : '');
        setSuggestedCategory(prod.suggestedCategory || '');
        setBrand(prod.brand || '');
        setModel(prod.model || '');
        setYear(prod.year ? String(prod.year) : '');
        setMileage(prod.mileage !== null && prod.mileage !== undefined ? String(prod.mileage) : '');

        const currentCatId = prod.categoryId || prod.category?.id || '';
        setCategoryId(currentCatId);
        if (currentCatId) {
          const path = findCategoryPath(tree, currentCatId);
          setSelectedCategoryName(
            path.length > 0 ? path.map((p) => p.name).join(' › ') : prod.category?.name || ''
          );
        }
      } catch {
        setNotAllowedError('Error de conexión al cargar la publicación.');
      } finally {
        setLoading(false);
      }
    };

    if (productId) {
      void loadData();
    }
  }, [productId, router]);

  const isVehicleCategory = useMemo(
    () => isVehicleCategoryInTree(categories, categoryId),
    [categories, categoryId]
  );

  const isClassifiedCategory = useMemo(
    () => isClassifiedCategoryInTree(categories, categoryId),
    [categories, categoryId]
  );

  const showSuggestionInput =
    selectedCategoryName.toLowerCase().includes('otros') ||
    selectedCategoryName.toLowerCase().includes('especificar');
  const parsedPrice = parseCurrencyInput(priceInput);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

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

    const numStock = parseInt(stock, 10);
    if (type === 'PRODUCTO' && !isClassifiedCategory && (Number.isNaN(numStock) || numStock < 0)) {
      toast.warning('Ingresá una cantidad de stock válida.');
      setIsSubmitting(false);
      return;
    }

    try {
      const response = await authFetch(`${API_BASE}/products/${productId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          price: parsedPrice,
          currency,
          deliveryMode: type === 'PRODUCTO' && !isClassifiedCategory ? deliveryMode : 'BOTH',
          stock: type === 'PRODUCTO' ? (isClassifiedCategory ? 1 : numStock) : 1,
          status,
          images,
          categoryId,
          condition: type === 'PRODUCTO' && condition ? condition : null,
          brand: isVehicleCategory ? brand : null,
          model: isVehicleCategory ? model : null,
          year: isVehicleCategory && year ? parseInt(year, 10) : null,
          mileage: isVehicleCategory && mileage ? parseInt(mileage, 10) : null,
          suggestedCategory: showSuggestionInput ? suggestedCategory : null,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        toast.success('Cambios guardados correctamente.');
        router.replace(`/product/${productId}`);
      } else {
        toast.error(data.error || 'No se pudieron guardar los cambios.');
        setIsSubmitting(false);
      }
    } catch {
      toast.error('Error de conexión al guardar cambios.');
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6 font-sans">
        <p className="text-lg font-bold text-[#1a237e] animate-pulse">
          Cargando publicación para editar...
        </p>
      </main>
    );
  }

  if (notAllowedError) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6 font-sans">
        <div className="bg-white border border-slate-200 rounded-3xl p-8 max-w-md text-center shadow-sm space-y-4">
          <p className="text-lg font-black text-[#d50000]">{notAllowedError}</p>
          <Link
            href="/dashboard"
            className="inline-block px-6 py-2.5 rounded-xl bg-[#1a237e] text-white font-bold text-sm"
          >
            Volver al panel
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 text-gray-900 p-4 md:p-6 pb-20 font-sans">
      <div className="container mx-auto max-w-3xl">
        <Link
          href="/dashboard"
          className="text-gray-500 hover:text-[#1a237e] mb-6 block w-fit font-bold transition-colors"
        >
          ← Volver al panel
        </Link>

        <div className="rounded-3xl bg-white p-6 md:p-10 shadow-sm border border-gray-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h1 className="text-2xl md:text-3xl font-black text-gray-900 tracking-tight">
                Editar Publicación
              </h1>
              <p className="text-xs text-slate-500 font-semibold mt-1">
                Tipo: <span className="text-[#1a237e] font-black">{type}</span>
              </p>
            </div>
            <Link
              href={`/product/${productId}`}
              className="text-xs font-bold text-[#1a237e] bg-indigo-50 hover:bg-indigo-100 px-4 py-2 rounded-xl w-fit"
            >
              Ver publicación ↗
            </Link>
          </div>

          <form onSubmit={handleSubmit} className="space-y-7">
            <ImageOrderUploader
              label={
                type === 'SERVICIO'
                  ? 'Imágenes del Servicio'
                  : type === 'INFOPRODUCTO'
                    ? 'Portada del Infoproducto'
                    : 'Fotos del Producto'
              }
              images={images}
              onChange={setImages}
              onUploadingChange={setIsUploading}
              disabled={isSubmitting}
            />

            <CategorySelector
              categories={categories}
              type={type}
              categoryId={categoryId}
              selectedCategoryName={selectedCategoryName}
              suggestedCategory={suggestedCategory}
              isLoading={false}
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
                        className={`flex items-center gap-2 cursor-pointer px-4 py-3.5 rounded-xl border transition-all w-full justify-center shadow-sm ${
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
                          className="text-[#1a237e]"
                        />
                        <span className="capitalize font-bold text-gray-800">
                          {cond.toLowerCase()}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                {!isClassifiedCategory && (
                  <div>
                    <label className="mb-2 block text-sm font-bold text-gray-700 uppercase tracking-wide">
                      Stock Disponible
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      className="w-full rounded-xl border border-gray-200 bg-slate-50 p-3.5 text-gray-900 font-medium focus:border-[#1a237e] focus:ring-2 focus:ring-[#1a237e] outline-none"
                    />
                  </div>
                )}
              </div>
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
                  className="w-full rounded-xl border border-gray-200 bg-slate-50 p-3.5 text-gray-900 font-medium focus:border-[#1a237e] focus:ring-2 focus:ring-[#1a237e] outline-none"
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
                          ? 'bg-[#1a237e] text-white'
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
                          ? 'bg-emerald-700 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      USD (U$S)
                    </button>
                  </div>
                </div>

                <div className="flex items-stretch rounded-xl">
                  <span className="inline-flex items-center justify-center px-4 rounded-l-xl border border-r-0 border-gray-200 bg-slate-100 text-[#1a237e] font-black text-base shrink-0">
                    {getCurrencySymbol(currency)}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={priceInput}
                    onChange={(e) => setPriceInput(formatCurrencyInput(e.target.value))}
                    className="w-full rounded-r-xl border border-gray-200 bg-slate-50 p-3.5 text-gray-900 font-black text-lg focus:border-[#1a237e] focus:ring-2 focus:ring-[#1a237e] outline-none"
                    required={type === 'PRODUCTO'}
                  />
                </div>

                {parsedPrice > 0 && currency === 'ARS' && !isClassifiedCategory && (
                  <p className="text-xs text-green-700 font-semibold mt-2">
                    Recibirás limpio: {formatProductPrice(parsedPrice * 0.95, 'ARS')} (5% comisión
                    de plataforma).
                  </p>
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
                  className="w-full rounded-xl border border-gray-200 bg-slate-50 p-3.5 text-gray-900 font-medium focus:border-[#1a237e] focus:ring-2 focus:ring-[#1a237e] outline-none resize-none"
                  required
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <Link
                href="/dashboard"
                className="px-6 py-4 rounded-xl border border-slate-200 text-slate-600 font-bold text-sm hover:bg-slate-50 text-center"
              >
                Cancelar
              </Link>
              <button
                type="submit"
                disabled={isSubmitting || isUploading}
                className="flex-1 bg-[#1a237e] hover:bg-[#121858] text-white font-black py-4 rounded-xl shadow-lg disabled:opacity-50 transition-all text-base"
              >
                {isSubmitting ? 'Guardando...' : 'Guardar Cambios'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
}