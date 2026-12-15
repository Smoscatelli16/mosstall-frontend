// app/dashboard/components/StoreLeadsAnalyticsCard.tsx
"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { API_BASE, authFetch } from '../../../lib/authSession';
import { CurrencyCode, formatProductPrice } from '../../../lib/currency';

interface StoreBasic {
  id: string;
  name: string;
}

interface LeadsAnalyticsPayload {
  storeId: string;
  storeName: string;
  isMerchantVerified: boolean;
  windowDays: number;
  totalLeads30d: number;
  totalLeads7d: number;
  leadsByProduct: Array<{
    productId: string;
    title: string;
    price: number;
    currency: CurrencyCode;
    status: string;
    isFeaturedActive: boolean;
    leads30d: number;
  }>;
  entitlements: {
    hasB2bAnalyticsPlan: boolean;
    featuredSlotsAvailable: number;
  };
}

export default function StoreLeadsAnalyticsCard({ stores }: { stores: StoreBasic[] }) {
  const [selectedStoreId, setSelectedStoreId] = useState<string>(stores[0]?.id || '');
  const [loading, setLoading] = useState(false);
  const [analytics, setAnalytics] = useState<LeadsAnalyticsPayload | null>(null);

  useEffect(() => {
    if (!selectedStoreId && stores.length > 0) {
      setSelectedStoreId(stores[0].id);
    }
  }, [stores, selectedStoreId]);

  useEffect(() => {
    if (!selectedStoreId) return;
    let cancelled = false;

    const loadLeads = async () => {
      setLoading(true);
      try {
        const res = await authFetch(
          `${API_BASE}/stores/${encodeURIComponent(selectedStoreId)}/leads-summary`,
          {},
          { redirectOnAuthFailure: false }
        );
        if (res.ok && !cancelled) {
          setAnalytics(await res.json());
        }
      } catch {
        // Silencioso en panel
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadLeads();
    return () => {
      cancelled = true;
    };
  }, [selectedStoreId]);

  if (stores.length === 0) return null;

  return (
    <section className="p-6 border-t border-slate-100 bg-slate-50/60 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
            📈 Métricas de Leads WhatsApp · Últimos 30 días
          </span>
          <h3 className="text-base font-black text-slate-900 mt-1">
            Consultas reales recibidas por publicación
          </h3>
        </div>

        {stores.length > 1 && (
          <select
            value={selectedStoreId}
            onChange={(e) => setSelectedStoreId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-black text-[#1a237e] outline-none"
          >
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <p className="text-xs font-bold text-[#1a237e] animate-pulse">
          Cargando métricas de leads...
        </p>
      ) : analytics ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="bg-white rounded-2xl p-4 border border-slate-200">
              <p className="text-[11px] font-bold uppercase text-slate-400">Leads 30 días</p>
              <p className="text-2xl font-black text-[#1a237e] mt-1">{analytics.totalLeads30d}</p>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-slate-200">
              <p className="text-[11px] font-bold uppercase text-slate-400">Leads últimos 7 días</p>
              <p className="text-2xl font-black text-emerald-700 mt-1">{analytics.totalLeads7d}</p>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-slate-200 col-span-2 sm:col-span-1">
              <p className="text-[11px] font-bold uppercase text-slate-400">Visibilidad B2B</p>
              <p className="text-xs font-black text-slate-800 mt-1.5">
                {analytics.entitlements.featuredSlotsAvailable > 0
                  ? `${analytics.entitlements.featuredSlotsAvailable} cupos destacados activos`
                  : 'Plan Base Gratuito (5% por venta)'}
              </p>
            </div>
          </div>

          {analytics.leadsByProduct.length === 0 ? (
            <p className="text-xs text-slate-500 font-medium bg-white rounded-2xl border border-slate-200 p-4">
              Todavía no se registraron clics en WhatsApp para esta tienda en los últimos 30 días.
            </p>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
              {analytics.leadsByProduct.slice(0, 8).map((row) => (
                <div
                  key={row.productId}
                  className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/product/${encodeURIComponent(row.productId)}`}
                      className="font-black text-slate-900 hover:text-[#1a237e] truncate block"
                    >
                      {row.title}
                    </Link>
                    <span className="text-[11px] text-slate-500 font-semibold">
                      {formatProductPrice(row.price, row.currency)}
                      {row.isFeaturedActive ? ' · ⭐ Destacada' : ''}
                    </span>
                  </div>
                  <span className="shrink-0 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-black">
                    💬 {row.leads30d} {row.leads30d === 1 ? 'lead' : 'leads'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}