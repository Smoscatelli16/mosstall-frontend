// app/se-busca/page.tsx
"use client";

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import posthog from 'posthog-js';
import { useToast } from '../../components/ui/ToastProvider';
import { API_BASE, authFetch, getAccessToken } from '../../lib/authSession';
import { parseCurrencyInput } from '../../lib/currency';
import NeedCreateForm from './components/NeedCreateForm';
import MyNeedsSection, { MyNeedItem } from './components/MyNeedsSection';
import HunterAlertsBanner from './components/HunterAlertsBanner';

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
        <NeedCreateForm
          title={title}
          description={description}
          budgetInput={budgetInput}
          selectedChip={selectedChip}
          isSubmitting={isSubmitting}
          onTitleChange={setTitle}
          onDescriptionChange={setDescription}
          onBudgetChange={setBudgetInput}
          onSelectChip={(label, titlePlaceholder, descriptionTemplate) => {
            setSelectedChip(label);
            setTitle(titlePlaceholder);
            setDescription(descriptionTemplate);
          }}
          onSubmit={handleCreateNeed}
        />

        <HunterAlertsBanner />

        <MyNeedsSection
          items={myNeeds}
          renewingId={renewingId}
          formatRelativeTime={formatRelativeTime}
          onRenew={(id) => void handleRenewNeed(id)}
        />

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