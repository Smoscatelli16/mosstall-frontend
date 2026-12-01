// app/product/[productId]/edit/page.tsx
"use client";

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import ImageOrderUploader from '../../../../components/ImageOrderUploader';
import { API_BASE, authFetch, getAccessToken, getStoredUser } from '../../../../lib/authSession';
import {
  CurrencyCode,
  formatCurrencyInput,
  formatProductPrice,
  getCurrencySymbol,
  normalizeCurrencyCode,
  numberToCurrencyInput,
  parseCurrencyInput,
} from '../../../../lib/currency';

type Category = {
  id: string;
  name: string;
  slug: string;
  children?: Category[];
};

type ListingType = 'PRODUCTO' | 'SERVICIO' | 'INFOPRODUCTO';
type ProductCondition = 'NUEVO' | 'USADO';

export default function EditProductPage() {
  const router = useRouter();
  const params = useParams();
  const productId = params?.productId as string;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);

  const [type, setType] = useState<ListingType>('PRODUCTO');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('ARS');
  const [stock, setStock] = useState('1');
  const [status, setStatus] = useState('DISPONIBLE');

  const [images, setImages] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const [categoryId, setCategoryId] = useState('');
  const [condition, setCondition] = useState<ProductCondition | ''>('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [mileage, setMileage] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!productId) return;

    const loadData = async () => {
      const token = getAccessToken();
      if (!token) {
        router.replace('/login');
        return;
      }

      try {
        const [prodRes, catRes] = await Promise.all([
          fetch(`${API_BASE}/products/${productId}`),
          fetch(`${API_BASE}/categories`),
        ]);

        if (!prodRes.ok) {
          throw new Error('No se encontró la publicación solicitada.');
        }

        const product = await prodRes.json();
        const storedUser = getStoredUser();
        let currentUserId = storedUser?.id || null;
        if (!currentUserId) {
          const parts = token.split('.');
          if (parts.length === 3) {
            currentUserId = JSON.parse(atob(parts[1])).userId || null;
          }
        }

        if (product.store?.owner?.id && currentUserId && product.store.owner.id !== currentUserId) {
          throw new Error('No tenés permisos para editar esta publicación.');
        }

        setType(product.type || 'PRODUCTO');
        setTitle(product.title || '');
        setDescription(product.description || '');
        setCurrency(normalizeCurrencyCode(product.currency));
        setPriceInput(numberToCurrencyInput(Number(product.price)));
        setStock(String(product.stock ?? 1));
        setStatus(product.status || 'DISPONIBLE');
        setImages(Array.isArray(product.images) ? product.images : []);
        setCategoryId(product.categoryId || '');
        setCondition(product.condition || '');
        setBrand(product.brand || '');
        setModel(product.model || '');
        setYear(product.year ? String(product.year) : '');
        setMileage(
          product.mileage !== null && product.mileage !== undefined ? String(product.mileage) : ''
        );

        if (catRes.ok) {
          setCategories(await catRes.json());
        }
      } catch (err: any) {
        setLoadError(err?.message || 'Error al cargar la publicación.');
      } finally {
        setLoading(false);
      }
    };

    void loadData();
  }, [productId, router]);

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

  const parsedPrice = parseCurrencyInput(priceInput);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');

    if (!title.trim() || !description.trim()) {
      setMessage('Error: El título y la descripción son obligatorios.');
      return;
    }

    if (type === 'PRODUCTO' && parsedPrice <= 0) {
      setMessage('Error: Ingresá un precio válido mayor a 0.');
      return;
    }

    const numStock = parseInt(stock, 10);
    if (type === 'PRODUCTO' && (Number.isNaN(numStock) || numStock < 0)) {
      setMessage('Error: El stock no puede ser negativo.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        price: parsedPrice,
        currency,
        images,
        status,
        stock: type === 'PRODUCTO' ? numStock : 1,
        categoryId: categoryId || undefined,
        condition: type === 'PRODUCTO' ? condition || null : null,
        brand: isVehicleCategory ? brand.trim() || null : null,
        model: isVehicleCategory ? model.trim() || null : null,
        year: isVehicleCategory && year ? parseInt(year, 10) : null,
        mileage: isVehicleCategory && mileage ? parseInt(mileage, 10) : null,
      };

      const res = await authFetch(`${API_BASE}/products/${productId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setMessage(`Error: ${data.error || 'No se pudo actualizar la publicación.'}`);
        setIsSubmitting(false);
        return;
      }

      setMessage('¡Publicación actualizada! Redirigiendo...');
      setTimeout(() => router.push(`/product/${productId}`), 1000);
    } catch {
      setMessage('Error de conexión al guardar cambios.');
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6 font-sans">
        <p className="text-xl font-bold text-[#1a237e] animate-pulse">Cargando publicación...</p>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 gap-4 font-sans">
        <p className="text-lg font-bold text-[#d50000] text-center">{loadError}</p>
        <Link href="/dashboard" className="text-sm font-bold text-[#1a237e] hover:underline">
          ← Volver a Mi Panel
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 text-gray-900 p-6 pb-20 font-sans">
      <div className="container mx-auto max-w-3xl">
        <div className="flex items-center justify-between mb-6">
          <Link
            href="/dashboard"
            className="text-gray-500 hover:text-[#1a237e] font-bold transition-colors"
          >
            &larr; Volver a Mi Panel
          </Link>
          <Link
            href={`/product/${productId}`}
            className="text-xs font-bold text-[#1a237e] hover:underline"
          >
            Ver publicación pública ↗
          </Link>
        </div>

        <div className="rounded-3xl bg-white p-6 md:p-10 shadow-sm border border-gray-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
            <h1 className="text-2xl md:text-3xl font-black text-gray-900 tracking-tight">
              Editar Publicación
            </h1>
            <span className="text-xs font-black uppercase tracking-wider bg-slate-100 text-slate-600 px-3 py-1 rounded-full w-fit">
              {type}
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-7">
            {/* Fotos con reordenamiento y Portada (Task 61C.2) */}
            <ImageOrderUploader
              label="Fotos y Orden de Portada"
              images={images}
              onChange={setImages}
              onUploadingChange={setIsUploading}
              disabled={isSubmitting}
            />

            <div>
              <label className="mb-2 block text-sm font-bold text-gray-700 uppercase tracking-wide">
                Título
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full rounded-xl border border-gray-200 bg-slate-50 p-3.5 text-gray-900 font-medium focus:border-[#1a237e] focus:ring-2 focus:ring-[#1a237e] outline-none"
              />
            </div>

            {/* Precio con separador de miles + Selector ARS / USD (Task 61C.1) */}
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
                  required={type === 'PRODUCTO'}
                  placeholder="1.800.000"
                  className="w-full rounded-r-xl border border-gray-200 bg-slate-50 p-3.5 text-gray-900 font-black text-lg focus:border-[#1a237e] focus:ring-2 focus:ring-[#1a237e] outline-none"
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
            </div>

            {type === 'PRODUCTO' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="mb-2 block text-sm font-bold text-gray-700 uppercase tracking-wide">
                    Condición
                  </label>
                  <div className="flex gap-3">
                    {(['NUEVO', 'USADO'] as ProductCondition[]).map((cond) => (
                      <label
                        key={cond}
                        className={`flex items-center gap-2 cursor-pointer px-4 py-3 rounded-xl border w-full justify-center ${
                          condition === cond
                            ? 'bg-blue-50 border-[#1a237e]/50 ring-1 ring-[#1a237e]/50'
                            : 'bg-slate-50 border-gray-200'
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
              </div>
            )}

            {isVehicleCategory && (
              <div className="bg-slate-50 p-5 rounded-xl border border-gray-200">
                <h3 className="text-[#1a237e] font-black mb-4 text-sm uppercase tracking-wider">
                  Detalles del Vehículo
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">
                      Marca
                    </label>
                    <input
                      type="text"
                      value={brand}
                      onChange={(e) => setBrand(e.target.value)}
                      className="w-full rounded-lg bg-white border border-gray-200 p-3 text-gray-900 font-medium outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">
                      Modelo
                    </label>
                    <input
                      type="text"
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                      className="w-full rounded-lg bg-white border border-gray-200 p-3 text-gray-900 font-medium outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">
                      Año
                    </label>
                    <input
                      type="number"
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      className="w-full rounded-lg bg-white border border-gray-200 p-3 text-gray-900 font-medium outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">
                      Kilómetros
                    </label>
                    <input
                      type="number"
                      value={mileage}
                      onChange={(e) => setMileage(e.target.value)}
                      className="w-full rounded-lg bg-white border border-gray-200 p-3 text-gray-900 font-medium outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="mb-2 block text-sm font-bold text-gray-700 uppercase tracking-wide">
                Descripción
              </label>
              <textarea
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                className="w-full rounded-xl border border-gray-200 bg-slate-50 p-3.5 text-gray-900 font-medium focus:border-[#1a237e] focus:ring-2 focus:ring-[#1a237e] outline-none resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting || isUploading}
              className="w-full bg-[#1a237e] hover:bg-[#121858] text-white font-black py-4 rounded-xl shadow-lg disabled:opacity-50 transition-transform hover:-translate-y-0.5 text-lg"
            >
              {isSubmitting ? 'Guardando cambios...' : 'Guardar Cambios'}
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
      </div>
    </main>
  );
}