// app/admin/components/AccountingExportTab.tsx
"use client";

import { useCallback, useEffect, useState } from 'react';
import { API_BASE, authFetch } from '../../../lib/authSession';

interface AccountingSummary {
  from: string;
  to: string;
  totalOperations: number;
  releasedCount: number;
  refundedCount: number;
  totalGrossCharged: number;
  totalPlatformCommission5Pct: number;
  totalServiceTax: number;
  totalNeoMandadosShipping: number;
  totalSellerNetPayout: number;
  totalRefunded: number;
  truncated: boolean;
}

interface AccountingRow {
  orderId: string;
  orderCode: string;
  state: string;
  paymentGateway: string;
  storeName: string;
  sellerName: string;
  releasedOrClosedAt: string;
  grossAmount: number;
  platformCommission5Pct: number;
  neoMandadosShippingCost: number;
  sellerNetPayout: number;
  refundedAmount: number;
}

const toDateInputValue = (date: Date): string => date.toISOString().slice(0, 10);

const formatArs = (value: number): string =>
  `$${Number(value || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function AccountingExportTab() {
  const [fromDate, setFromDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 29);
    return toDateInputValue(d);
  });
  const [toDate, setToDate] = useState<string>(() => toDateInputValue(new Date()));

  const [loading, setLoading] = useState(false);
  const [downloadingFormat, setDownloadingFormat] = useState<'csv' | 'xlsx' | null>(null);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState<AccountingSummary | null>(null);
  const [previewRows, setPreviewRows] = useState<AccountingRow[]>([]);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({ from: fromDate, to: toDate });
      const res = await authFetch(`${API_BASE}/admin/accounting/summary?${qs.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'No se pudo consultar el resumen contable.');
        return;
      }
      setSummary(data.summary || null);
      setPreviewRows(Array.isArray(data.previewRows) ? data.previewRows : []);
    } catch {
      setError('Error de conexión al consultar el período contable.');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const handleDownload = async (format: 'csv' | 'xlsx') => {
    setDownloadingFormat(format);
    setError('');
    try {
      const qs = new URLSearchParams({ from: fromDate, to: toDate, format });
      const res = await authFetch(`${API_BASE}/admin/accounting/export?${qs.toString()}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || `No se pudo descargar el reporte ${format.toUpperCase()}.`);
        return;
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mission-vende-contable-${fromDate}-a-${toDate}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setError('Error de conexión al descargar el archivo contable.');
    } finally {
      setDownloadingFormat(null);
    }
  };

  return (
    <section className="space-y-5">
      <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-black text-slate-900">
              Exportación Contable SAS (Operaciones Cerradas)
            </h2>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Rango máximo de 93 días por descarga. Cada exportación queda auditada en AdminAuditLog
              con sanitización anti-fórmulas.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-2.5">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Desde
              </label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Hasta
              </label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900"
              />
            </div>

            <button
              type="button"
              onClick={() => void loadSummary()}
              disabled={loading}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-black"
            >
              {loading ? 'Consultando...' : 'Actualizar'}
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-[#d50000]">
            {error}
          </div>
        )}

        {summary && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <p className="text-[10px] font-bold uppercase text-slate-400">Operaciones</p>
              <p className="text-lg font-black text-slate-900 mt-0.5">{summary.totalOperations}</p>
              <p className="text-[10px] text-slate-500 font-semibold">
                {summary.releasedCount} liq. / {summary.refundedCount} reemb.
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <p className="text-[10px] font-bold uppercase text-slate-400">Bruto Cobrado</p>
              <p className="text-sm font-black text-slate-900 mt-1">
                {formatArs(summary.totalGrossCharged)}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200">
              <p className="text-[10px] font-bold uppercase text-[#1a237e]">Comisión 5%</p>
              <p className="text-sm font-black text-[#1a237e] mt-1">
                {formatArs(summary.totalPlatformCommission5Pct)}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <p className="text-[10px] font-bold uppercase text-slate-400">Envíos Neo Mandados</p>
              <p className="text-sm font-black text-sky-700 mt-1">
                {formatArs(summary.totalNeoMandadosShipping)}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200">
              <p className="text-[10px] font-bold uppercase text-emerald-800">Neto Vendedores</p>
              <p className="text-sm font-black text-emerald-800 mt-1">
                {formatArs(summary.totalSellerNetPayout)}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-red-50/70 border border-red-200">
              <p className="text-[10px] font-bold uppercase text-[#d50000]">Reembolsos</p>
              <p className="text-sm font-black text-[#d50000] mt-1">
                {formatArs(summary.totalRefunded)}
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            disabled={downloadingFormat !== null}
            onClick={() => void handleDownload('xlsx')}
            className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-black shadow-xs"
          >
            {downloadingFormat === 'xlsx' ? 'Generando Excel...' : '📊 Descargar Excel (.XLSX)'}
          </button>
          <button
            type="button"
            disabled={downloadingFormat !== null}
            onClick={() => void handleDownload('csv')}
            className="px-5 py-2.5 rounded-xl bg-[#1a237e] hover:bg-[#121858] disabled:opacity-50 text-white text-xs font-black shadow-xs"
          >
            {downloadingFormat === 'csv' ? 'Generando CSV...' : '📄 Descargar CSV (.CSV)'}
          </button>
          {summary?.truncated && (
            <span className="text-[11px] font-bold text-amber-700">
              ⚠️ El período superó 5.000 filas; acotá el rango de fechas para descargar el detalle
              completo.
            </span>
          )}
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-black text-slate-900">
            Vista previa (hasta 20 operaciones del período)
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-black">Orden</th>
                <th className="px-4 py-3 font-black">Estado</th>
                <th className="px-4 py-3 font-black">Tienda</th>
                <th className="px-4 py-3 font-black">Pasarela</th>
                <th className="px-4 py-3 font-black text-right">Bruto</th>
                <th className="px-4 py-3 font-black text-right">Comisión 5%</th>
                <th className="px-4 py-3 font-black text-right">Neto Vend.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {previewRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400 font-semibold">
                    No hay operaciones liquidadas o reembolsadas en el rango seleccionado.
                  </td>
                </tr>
              ) : (
                previewRows.map((row) => (
                  <tr key={row.orderId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-bold text-slate-800">
                      #{row.orderCode}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                          row.state === 'FUNDS_RELEASED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-[#d50000]'
                        }`}
                      >
                        {row.state}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-800">{row.storeName}</td>
                    <td className="px-4 py-3 text-slate-600 font-semibold">{row.paymentGateway}</td>
                    <td className="px-4 py-3 text-right font-bold text-slate-800">
                      {formatArs(row.grossAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-black text-[#1a237e]">
                      {formatArs(row.platformCommission5Pct)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-700">
                      {formatArs(row.sellerNetPayout)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}