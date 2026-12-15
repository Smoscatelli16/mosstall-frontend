// app/admin/page.tsx
"use client";

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  API_BASE,
  EscrowOperation,
  IntelligencePayload,
  KycStoreItem,
  OverviewKpis,
} from './types';
import EscrowMediationTab from './components/EscrowMediationTab';
import KycAuditTab from './components/KycAuditTab';
import IntelligenceTab from './components/IntelligenceTab';
import WithdrawalsTab, { WithdrawalRequestItem } from './components/WithdrawalsTab';
import AccountingExportTab from './components/AccountingExportTab';
import { authFetch, clearSession, getAccessToken } from '../../lib/authSession';

export default function AdminOperationsConsolePage() {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<
    'escrow' | 'kyc' | 'withdrawals' | 'intelligence' | 'accounting'
  >('escrow');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [kpis, setKpis] = useState<OverviewKpis | null>(null);
  const [posthogUrl, setPosthogUrl] = useState('https://us.posthog.com');

  const [kycFilter, setKycFilter] = useState<'PENDING' | 'VERIFIED' | 'ALL'>('PENDING');
  const [kycStores, setKycStores] = useState<KycStoreItem[]>([]);

  const [escrowFilter, setEscrowFilter] = useState<'ACTIVE' | 'DISPUTED' | 'PAID_HELD' | 'CLOSED'>(
    'ACTIVE'
  );
  const [operations, setOperations] = useState<EscrowOperation[]>([]);

  const [withdrawalFilter, setWithdrawalFilter] = useState<'OPEN' | 'CLOSED' | 'ALL'>('OPEN');
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequestItem[]>([]);

  const [intelWindow, setIntelWindow] = useState<'DAILY' | 'WEEKLY'>('DAILY');
  const [intelCategory, setIntelCategory] = useState<string>('ALL');
  const [intelZone, setIntelZone] = useState<string>('');
  const [intelligence, setIntelligence] = useState<IntelligencePayload | null>(null);

  const loadOverview = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      router.push('/login');
      return false;
    }
    const res = await authFetch(`${API_BASE}/admin/overview`);
    if (!res.ok) {
      if (res.status === 401) {
        clearSession();
        router.push('/login');
        return false;
      }
      if (res.status === 403) {
        router.push('/dashboard');
        return false;
      }
      throw new Error('No se pudo validar la sesión administrativa.');
    }
    const data = await res.json();
    setKpis(data.kpis);
    if (data.posthogDashboardUrl) setPosthogUrl(data.posthogDashboardUrl);
    return true;
  }, [router]);

  const loadKycQueue = useCallback(async () => {
    const res = await authFetch(`${API_BASE}/admin/kyc/queue?status=${kycFilter}`);
    if (res.ok) {
      const json = await res.json();
      setKycStores(json.data || []);
    }
  }, [kycFilter]);

  const loadEscrowOperations = useCallback(async () => {
    const res = await authFetch(`${API_BASE}/admin/escrow/operations?state=${escrowFilter}`);
    if (res.ok) {
      const json = await res.json();
      setOperations(json.data || []);
    }
  }, [escrowFilter]);

  const loadWithdrawals = useCallback(async () => {
    const res = await authFetch(`${API_BASE}/admin/withdrawals?status=${withdrawalFilter}`);
    if (res.ok) {
      const json = await res.json();
      setWithdrawals(json.data || []);
    }
  }, [withdrawalFilter]);

  const loadIntelligence = useCallback(async () => {
    const params = new URLSearchParams({
      windowType: intelWindow,
      category: intelCategory,
      ...(intelZone.trim() ? { zone: intelZone.trim() } : {}),
    });
    const res = await authFetch(`${API_BASE}/admin/intelligence?${params.toString()}`);
    if (res.ok) {
      const json = await res.json();
      setIntelligence(json);
    }
  }, [intelWindow, intelCategory, intelZone]);

  useEffect(() => {
    const bootstrap = async () => {
      try {
        setLoading(true);
        const authorized = await loadOverview();
        if (!authorized) return;
        await Promise.all([
          loadKycQueue(),
          loadEscrowOperations(),
          loadWithdrawals(),
          loadIntelligence(),
        ]);
      } catch (err: any) {
        setError(err.message || 'Error cargando la consola operativa.');
      } finally {
        setLoading(false);
      }
    };
    void bootstrap();
  }, [loadOverview, loadKycQueue, loadEscrowOperations, loadWithdrawals, loadIntelligence]);

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 p-6 md:p-10">
        <div className="container mx-auto max-w-6xl space-y-6 animate-pulse">
          <div className="h-24 bg-white rounded-3xl border border-gray-200" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="h-24 bg-white rounded-2xl border border-gray-200" />
            <div className="h-24 bg-white rounded-2xl border border-gray-200" />
            <div className="h-24 bg-white rounded-2xl border border-gray-200" />
            <div className="h-24 bg-white rounded-2xl border border-gray-200" />
          </div>
          <div className="h-96 bg-white rounded-3xl border border-gray-200" />
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white border border-red-200 rounded-2xl p-6 max-w-md text-center shadow-sm">
          <p className="text-[#d50000] font-black text-lg mb-2">Error de Acceso</p>
          <p className="text-gray-600 text-sm mb-4">{error}</p>
          <Link href="/dashboard" className="text-[#1a237e] font-bold underline text-sm">
            Volver al Dashboard
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 text-gray-900 p-4 md:p-8">
      <div className="container mx-auto max-w-6xl space-y-6">
        <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <span className="text-[11px] font-black uppercase tracking-widest text-[#1a237e] bg-blue-50 px-3 py-1 rounded-full">
              Centro de Comando • Fase 7
            </span>
            <h1 className="text-2xl md:text-3xl font-black text-gray-900 mt-2 tracking-tight">
              Consola de Operaciones MossTall
            </h1>
            <p className="text-sm text-gray-500 font-medium">
              Auditoría KYC comercial, mediación del fideicomiso, contabilidad SAS e inteligencia territorial
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={posthogUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-colors"
            >
              📊 Abrir PostHog
            </a>
            <Link
              href="/dashboard"
              className="bg-slate-100 hover:bg-slate-200 text-gray-700 text-xs font-bold px-4 py-2.5 rounded-xl transition-colors"
            >
              ← Volver a Mi Panel
            </Link>
          </div>
        </div>

        {kpis && (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
              <p className="text-[11px] font-bold text-gray-400 uppercase">KYC Pendientes</p>
              <p className="text-2xl font-black text-[#1a237e] mt-1">{kpis.pendingStoresCount}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
              <p className="text-[11px] font-bold text-gray-400 uppercase">Tiendas Verif.</p>
              <p className="text-2xl font-black text-emerald-600 mt-1">{kpis.verifiedStoresCount}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
              <p className="text-[11px] font-bold text-gray-400 uppercase">En Custodia</p>
              <p className="text-2xl font-black text-amber-600 mt-1">{kpis.heldOrdersCount}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
              <p className="text-[11px] font-bold text-gray-400 uppercase">Disputas</p>
              <p className="text-2xl font-black text-[#d50000] mt-1">{kpis.disputedOrdersCount}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
              <p className="text-[11px] font-bold text-gray-400 uppercase">Envíos Activos</p>
              <p className="text-2xl font-black text-sky-600 mt-1">{kpis.activeShipmentsCount}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
              <p className="text-[11px] font-bold text-gray-400 uppercase">Alertas IVIT</p>
              <p className="text-2xl font-black text-orange-600 mt-1">{kpis.ivitAlertsCount}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
              <p className="text-[11px] font-bold text-gray-400 uppercase">Pedidos Urgentes</p>
              <p className="text-2xl font-black text-purple-700 mt-1">{kpis.urgentNeedsCount}</p>
            </div>
          </div>
        )}

        <div className="flex border-b border-gray-200 overflow-x-auto gap-2">
          <button
            onClick={() => setActiveTab('escrow')}
            className={`pb-3 px-5 text-sm font-black border-b-[3px] whitespace-nowrap transition-colors ${
              activeTab === 'escrow'
                ? 'border-[#1a237e] text-[#1a237e]'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            ⚖️ Mediador Fiduciario y Logística ({operations.length})
          </button>
          <button
            onClick={() => setActiveTab('kyc')}
            className={`pb-3 px-5 text-sm font-black border-b-[3px] whitespace-nowrap transition-colors ${
              activeTab === 'kyc'
                ? 'border-[#1a237e] text-[#1a237e]'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            🪪 Auditoría KYC Comercios ({kycStores.length})
          </button>
          <button
            onClick={() => setActiveTab('withdrawals')}
            className={`pb-3 px-5 text-sm font-black border-b-[3px] whitespace-nowrap transition-colors ${
              activeTab === 'withdrawals'
                ? 'border-[#d50000] text-[#d50000]'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            ↩️ Arrepentimientos Res. 424/2020 ({withdrawals.length})
          </button>
          <button
            onClick={() => setActiveTab('accounting')}
            className={`pb-3 px-5 text-sm font-black border-b-[3px] whitespace-nowrap transition-colors ${
              activeTab === 'accounting'
                ? 'border-emerald-700 text-emerald-700'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            📑 Contabilidad SAS (CSV / XLSX)
          </button>
          <button
            onClick={() => setActiveTab('intelligence')}
            className={`pb-3 px-5 text-sm font-black border-b-[3px] whitespace-nowrap transition-colors ${
              activeTab === 'intelligence'
                ? 'border-[#1a237e] text-[#1a237e]'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            📡 Inteligencia Territorial y Analítica
          </button>
        </div>

        {activeTab === 'escrow' && (
          <EscrowMediationTab
            operations={operations}
            filter={escrowFilter}
            onFilterChange={setEscrowFilter}
            onRefresh={async () => {
              await Promise.all([loadOverview(), loadEscrowOperations()]);
            }}
          />
        )}

        {activeTab === 'kyc' && (
          <KycAuditTab
            stores={kycStores}
            filter={kycFilter}
            onFilterChange={setKycFilter}
            onRefresh={async () => {
              await Promise.all([loadOverview(), loadKycQueue()]);
            }}
          />
        )}

        {activeTab === 'withdrawals' && (
          <WithdrawalsTab
            items={withdrawals}
            filter={withdrawalFilter}
            onFilterChange={setWithdrawalFilter}
            onRefresh={loadWithdrawals}
          />
        )}

        {activeTab === 'accounting' && <AccountingExportTab />}

        {activeTab === 'intelligence' && intelligence && (
          <IntelligenceTab
            intelligence={intelligence}
            windowType={intelWindow}
            category={intelCategory}
            zone={intelZone}
            onWindowChange={setIntelWindow}
            onCategoryChange={setIntelCategory}
            onZoneChange={setIntelZone}
            onApplyFilters={loadIntelligence}
          />
        )}
      </div>
    </main>
  );
}