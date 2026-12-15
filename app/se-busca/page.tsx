// app/se-busca/page.tsx
"use client";

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import posthog from 'posthog-js';
import { useToast } from '../../components/ui/ToastProvider';
import { API_BASE, authFetch, getAccessToken } from '../../lib/authSession';
import { formatCurrencyInput, parseCurrencyInput } from '../../lib/currency';

interface NeedListing {
  id: string;
  title: string;
  description: string;
  estimatedBudget: number | null;
  status: string;
  createdAt: string;
  expiresAt?: string | null;
  user: {
    id: string;
    name: string | null;
    addresses?: Array<{
      city: string;
      province: string;
    }>;
  };
}

interface MyNeedItem {
  id: string;
  title: string;
  status: 'OPEN' | 'FULFILLED' | 'CANCELLED' | 'EXPIRED';
  estimatedBudget: number | null;
  createdAt: string;
  expiresAt?: string | null;
}

const INSPIRATION_CHIPS: Array<{
  label: string;
  categoryTag: string;
  titlePlaceholder: string;
  descriptionTemplate: string;
}> = [
  {
    label: 'Repuesto o accesorio automotor',
    categoryTag: 'Vehículos',
    titlePlaceholder: 'Busco repuesto / accesorio automotor: ',
    descriptionTemplate:
      'Necesito cotización con disponibilidad inmediata en Misiones. Indicar estado (nuevo o usado) y compatibilidad.',
  },
  {
    label: 'Celular en buen estado',
    categoryTag: 'Tecnología',
    titlePlaceholder: 'Busco celular: ',
    descriptionTemplate:
      'Busco equipo libre, sin detalles de pantalla ni batería, con caja o cargador original. Pago al retirar o por fideicomiso.',
  },
  {
    label: 'Electricista o técnico matriculado',
    categoryTag: 'Servicios',
    titlePlaceholder: 'Necesito técnico / electricista para ',
    descriptionTemplate:
      'Trabajo a domicilio en Posadas / zona cercana. Indicar disponibilidad horaria y presupuesto estimado.',
  },
  {
    label: 'Mueble o electrodoméstico',
    categoryTag: 'Hogar y Electro',
    titlePlaceholder: 'Busco mueble / electrodoméstico: ',
    descriptionTemplate:
      'En buen estado de funcionamiento, con posibilidad de retiro local o envío por flete.',
  },
];

const formatRelativeTime = (isoDate: string): string => {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 60_000) return 'Hace instantes';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `Hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Hace ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Ayer';
  if (days < 30) return `Hace ${days} días`;
  return new Date(isoDate).toLocaleDateString('es-AR');
};

function MercadoInversoContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const initialQuery = searchParams.get('q') || '';

  const [needs, setNeeds] = useState<NeedListing[]>([]);
  const [myNeeds, setMyNeeds] = useState<MyNeedItem[]>([]);
  const [renewingId, setRenewingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [filterText, setFilterText] = useState('');

  const [title, setTitle] = useState(initialQuery);
  const [description, setDescription] = useState('');
  const [budgetInput, setBudgetInput] = useState('');
  const [selectedChip, setSelectedChip] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (initialQuery) {
      setTitle(initialQuery);
    }
  }, [initialQuery]);

  const fetchNeeds = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/needs`);
      if (!res.ok) throw new Error('Error al cargar las necesidades');
      const data = await res.json();
      setNeeds(Array.isArray(data) ? data : []);
      setError('');
    } catch (err) {
      console.error(err);
      setError('No se pudieron cargar los anuncios. Intentá nuevamente más tarde.');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchMyNeeds = useCallback(async () => {
    if (!getAccessToken()) return;
    try {
      const res = await authFetch(
        `${API_BASE}/needs/mine`,
        {},
        { redirectOnAuthFailure: false }
      );
      if (res.ok) {
        const data = await res.json();
        setMyNeeds(Array.isArray(data) ? data : []);
      }
    } catch {
      // Ignorar si no hay sesión
    }
  }, []);

  useEffect(() => {
    void fetchNeeds();
    void fetchMyNeeds();
  }, [fetchNeeds, fetchMyNeeds]);

  const handleRenewNeed = async (needId: string) => {
    setRenewingId(needId);
    try {
      const res = await authFetch(`${API_BASE}/needs/${encodeURIComponent(needId)}/renew`, {
        method: 'PATCH',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        toast.success(data.message || 'Búsqueda reactivada por 30 días más.');
        void fetchNeeds();
        void fetchMyNeeds();
      } else {
        toast.error(data.error || 'No se pudo reactivar la búsqueda.');
      }
    } catch {
      toast.error('Error de conexión al reactivar la búsqueda.');
    } finally {
      setRenewingId(null);
    }
  };

  const handleApplyChip = (chip: (typeof INSPIRATION_CHIPS)[number]) => {
    setSelectedChip(chip.label);
    setTitle(chip.titlePlaceholder);
    setDescription(chip.descriptionTemplate);
  };

  const handleOffer = async (needId: string) => {
    setActionLoading(needId);
    try {
      const token = getAccessToken();
      if (!token) {
        toast.warning('Debes iniciar sesión para responder con una oferta.');
        router.push('/login?redirect=/se-busca');
        return;
      }

      const res = await authFetch(
        `${API_BASE}/chat/${needId}`,
        {},
        { redirectOnAuthFailure: false }
      );

      if (res.status === 401) {
        toast.warning('Tu sesión expiró. Por favor, iniciá sesión nuevamente.');
        router.push('/login?redirect=/se-busca');
        return;
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al conectar con el comprador');

      posthog.capture('reverse_offer_submitted', { need_id: needId });
      router.push(`/chat/${data.id}`);
    } catch (err: any) {
      toast.error(err?.message || 'Error al conectar con el comprador.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCreateNeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      toast.warning('Completá qué buscás y una breve descripción.');
      return;
    }

    setIsSubmitting(true);
    try {
      const token = getAccessToken();
      if (!token) {
        toast.warning('Iniciá sesión para publicar tu pedido en el Mercado Inverso.');
        router.push(`/login?redirect=${encodeURIComponent(`/se-busca?q=${title.trim()}`)}`);
        return;
      }

      const numericBudget = budgetInput ? parseCurrencyInput(budgetInput) : null;

      const res = await authFetch(
        `${API_BASE}/needs`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim(),
            estimatedBudget: numericBudget && numericBudget > 0 ? numericBudget : null,
          }),
        },
        { redirectOnAuthFailure: false }
      );

      if (res.status === 401) {
        toast.warning('Tu sesión expiró. Iniciá sesión nuevamente.');
        router.push('/login?redirect=/se-busca');
        return;
      }

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'No se pudo publicar el pedido.');
      }

      posthog.capture('reverse_request_created', {
        budget_offered: numericBudget && numericBudget > 0 ? numericBudget : null,
        title_keywords: title.trim().toLowerCase(),
      });

      setTitle('');
      setDescription('');
      setBudgetInput('');
      setSelectedChip(null);
      toast.success('¡Pedido publicado! Estará activo por 30 días en el tablón.');
      void fetchNeeds();
      void fetchMyNeeds();
    } catch (err: any) {
      toast.error(err?.message || 'Error al publicar la necesidad.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const visibleNeeds = filterText.trim()
    ? needs.filter((n) => {
        const q = filterText.toLowerCase();
        return (
          n.title.toLowerCase().includes(q) ||
          n.description.toLowerCase().includes(q) ||
          (n.user?.name || '').toLowerCase().includes(q)
        );
      })
    : needs;

  return (
    <div className="min-h-screen bg-slate-50 py-6 md:py-8 font-sans">
      <div className="container mx-auto px-4 max-w-6xl space-y-8">
        <section className="rounded-3xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
          <div className="bg-gradient-to-r from-[#1a237e] via-[#1e3a8a] to-purple-900 p-6 md:p-8 text-white">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest bg-white/15 border border-white/20 px-3 py-1 rounded-full">
                🔄 Mercado Inverso · Misiones
              </span>
              <Link
                href="/"
                className="text-xs font-bold text-white/80 hover:text-white transition-colors"
              >
                ← Volver al catálogo
              </Link>
            </div>

            <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight">
              ¿No encontrás lo que buscás? Pedilo acá.
            </h1>
            <p className="text-sm sm:text-base text-blue-100 font-medium mt-1.5 max-w-2xl">
              Publicá tu necesidad gratis y dejá que comercios, técnicos y vendedores de Misiones te
              envíen su propuesta directa.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5 pt-5 border-t border-white/15 text-xs">
              <div className="bg-white/10 rounded-2xl p-3.5 border border-white/10">
                <span className="font-black text-amber-300 block mb-0.5">1. Contás qué buscás</span>
                <span className="text-blue-100">
                  Describí el producto, repuesto o servicio y tu presupuesto estimado.
                </span>
              </div>
              <div className="bg-white/10 rounded-2xl p-3.5 border border-white/10">
                <span className="font-black text-amber-300 block mb-0.5">
                  2. Vendedores responden
                </span>
                <span className="text-blue-100">
                  Los comercios locales con stock te contactan directo por chat.
                </span>
              </div>
              <div className="bg-white/10 rounded-2xl p-3.5 border border-white/10">
                <span className="font-black text-amber-300 block mb-0.5">
                  3. Elegís la mejor oferta
                </span>
                <span className="text-blue-100">
                  Comparás precio, entrega y cerrás con respaldo en Mission Vende.
                </span>
              </div>
            </div>
          </div>

          <div className="p-6 md:p-8 space-y-5">
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-slate-500 mb-2.5">
                Ejemplos rápidos en 1 clic:
              </p>
              <div className="flex flex-wrap gap-2">
                {INSPIRATION_CHIPS.map((chip) => {
                  const active = selectedChip === chip.label;
                  return (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => handleApplyChip(chip)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all ${
                        active
                          ? 'bg-[#1a237e] text-white border-[#1a237e] shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#1a237e]/40 hover:bg-indigo-50/50'
                      }`}
                    >
                      ✨ {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleCreateNeed} className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-8">
                <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1.5">
                  ¿Qué estás buscando? *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej: Óptica delantera Toyota Hilux 2018 o Electricista en Posadas"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900 focus:border-[#1a237e] focus:bg-white outline-none transition-colors"
                />
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1.5">
                  Presupuesto estimado (ARS)
                </label>
                <div className="flex items-stretch">
                  <span className="inline-flex items-center px-3.5 rounded-l-xl border border-r-0 border-slate-200 bg-slate-100 text-[#1a237e] font-black text-sm">
                    $
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={budgetInput}
                    onChange={(e) => setBudgetInput(formatCurrencyInput(e.target.value))}
                    placeholder="Opcional (ej. 150.000)"
                    className="w-full rounded-r-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm font-black text-slate-900 focus:border-[#1a237e] focus:bg-white outline-none transition-colors"
                  />
                </div>
              </div>

              <div className="md:col-span-9">
                <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1.5">
                  Detalles de tu búsqueda *
                </label>
                <textarea
                  required
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Contá modelo, estado deseado, zona de entrega o urgencia para recibir mejores ofertas..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-900 focus:border-[#1a237e] focus:bg-white outline-none transition-colors resize-none"
                />
              </div>

              <div className="md:col-span-3 flex items-end">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-[#d50000] hover:bg-red-700 disabled:opacity-50 text-white font-black py-3.5 px-5 rounded-xl text-sm shadow-md transition-all active:scale-[0.98]"
                >
                  {isSubmitting ? 'Publicando...' : 'Publicar Pedido'}
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* Mis Búsquedas + Reactivación en 1 clic tras 30 días (Task 68.4) */}
        {myNeeds.length > 0 && (
          <section className="bg-white rounded-3xl border border-slate-200 p-5 md:p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-black text-slate-900">
                Mis pedidos publicados ({myNeeds.length})
              </h2>
              <span className="text-[11px] font-semibold text-slate-500">
                Los pedidos sin actividad se archivan a los 30 días
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {myNeeds.map((item) => {
                const canRenew = item.status === 'EXPIRED' || item.status === 'CANCELLED';
                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-black text-slate-900 truncate">{item.title}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span
                          className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                            item.status === 'OPEN'
                              ? 'bg-emerald-100 text-emerald-800'
                              : item.status === 'EXPIRED'
                                ? 'bg-amber-100 text-amber-800'
                                : item.status === 'FULFILLED'
                                  ? 'bg-blue-100 text-[#1a237e]'
                                  : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {item.status === 'OPEN'
                            ? 'Activo'
                            : item.status === 'EXPIRED'
                              ? 'Archivado (30d)'
                              : item.status === 'FULFILLED'
                                ? 'Concretado'
                                : 'Cancelado'}
                        </span>
                        <span className="text-[11px] text-slate-400 font-semibold">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                    </div>

                    {canRenew && (
                      <button
                        type="button"
                        onClick={() => void handleRenewNeed(item.id)}
                        disabled={renewingId === item.id}
                        className="shrink-0 px-3 py-2 rounded-xl bg-[#1a237e] hover:bg-[#121858] disabled:opacity-50 text-white font-black text-xs transition-colors"
                      >
                        {renewingId === item.id ? 'Reactivando...' : '🔄 Reactivar 30d'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                Pedidos activos en Misiones ({visibleNeeds.length})
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                Si tenés stock o brindás el servicio, respondé directo con tu propuesta.
              </p>
            </div>

            {needs.length > 0 && (
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Filtrar pedidos activos..."
                className="w-full sm:w-64 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#1a237e]"
              />
            )}
          </div>

          {loading && (
            <div className="flex justify-center items-center py-16">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#1a237e]" />
            </div>
          )}

          {error && (
            <div className="bg-red-50 text-[#d50000] p-4 rounded-2xl text-center font-bold text-sm border border-red-200">
              {error}
            </div>
          )}

          {!loading && !error && visibleNeeds.length === 0 && (
            <div className="text-center py-14 bg-white rounded-3xl shadow-xs border border-slate-200 px-4">
              <span className="text-4xl mb-3 block">📣</span>
              <h3 className="text-lg font-black text-slate-900">
                {filterText
                  ? 'Ningún pedido coincide con ese filtro'
                  : 'Sé el primero en publicar una búsqueda hoy'}
              </h3>
              <p className="text-slate-500 text-sm mt-1 max-w-md mx-auto">
                Completá el formulario de arriba y notificaremos automáticamente a vendedores y
                comercios registrados en Misiones.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {!loading &&
              visibleNeeds.map((need) => {
                const userAddress = need.user?.addresses?.[0];
                const locationText = userAddress
                  ? `${userAddress.city}, ${userAddress.province}`
                  : 'Misiones';

                return (
                  <article
                    key={need.id}
                    className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 hover:border-[#1a237e]/40 hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="bg-purple-100 text-purple-800 text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider">
                          Buscando
                        </span>
                        <span className="text-[11px] text-slate-400 font-semibold">
                          {formatRelativeTime(need.createdAt)}
                        </span>
                      </div>

                      <h3 className="text-lg font-black text-slate-900 mb-2 leading-snug">
                        {need.title}
                      </h3>

                      <p className="text-slate-600 text-sm mb-4 line-clamp-3 leading-relaxed">
                        {need.description}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-500 mb-3">
                        <span className="bg-slate-100 px-2.5 py-1 rounded-lg">
                          📍 {locationText}
                        </span>
                        {need.user?.name && (
                          <span className="bg-slate-100 px-2.5 py-1 rounded-lg truncate max-w-[160px]">
                            👤 {need.user.name}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 pt-4 border-t border-slate-100">
                      <div className="flex justify-between items-center mb-3.5">
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                          Presupuesto
                        </span>
                        <span className="text-lg font-black text-emerald-700">
                          {need.estimatedBudget
                            ? `$${Number(need.estimatedBudget).toLocaleString('es-AR')}`
                            : 'A convenir'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleOffer(need.id)}
                        disabled={actionLoading === need.id}
                        className="w-full bg-[#1a237e] hover:bg-[#121858] text-white font-black py-3 rounded-xl text-sm transition-colors disabled:opacity-50 flex justify-center items-center gap-2 shadow-xs"
                      >
                        {actionLoading === need.id ? (
                          <span className="animate-pulse">Conectando...</span>
                        ) : (
                          <span>Tengo esto / Responder oferta →</span>
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
          </div>
        </section>
      </div>
    </div>
  );
}

export default function SeBuscaPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <p className="text-[#1a237e] font-bold animate-pulse">Cargando Mercado Inverso...</p>
        </div>
      }
    >
      <MercadoInversoContent />
    </Suspense>
  );
}