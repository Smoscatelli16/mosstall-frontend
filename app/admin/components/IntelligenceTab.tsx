// src/app/admin/components/IntelligenceTab.tsx
"use client";

import { IntelligencePayload } from '../types';

type Props = {
  intelligence: IntelligencePayload;
  windowType: 'DAILY' | 'WEEKLY';
  category: string;
  zone: string;
  onWindowChange: (next: 'DAILY' | 'WEEKLY') => void;
  onCategoryChange: (next: string) => void;
  onZoneChange: (next: string) => void;
  onApplyFilters: () => Promise<void>;
};

export default function IntelligenceTab({
  intelligence,
  windowType,
  category,
  zone,
  onWindowChange,
  onCategoryChange,
  onZoneChange,
  onApplyFilters,
}: Props) {
  const ivitBadgeClass = (level: string) => {
    if (level === 'CRITICAL') return 'bg-red-100 text-[#d50000] border-red-200';
    if (level === 'ALERT') return 'bg-orange-100 text-orange-800 border-orange-200';
    if (level === 'ELEVATED') return 'bg-amber-100 text-amber-800 border-amber-200';
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  };

  const sentimentBadgeClass = (label: string) => {
    if (label === 'URGENT') return 'bg-red-100 text-[#d50000]';
    if (label === 'FRUSTRATED') return 'bg-amber-100 text-amber-800';
    if (label === 'OPPORTUNITY') return 'bg-blue-100 text-[#1a237e]';
    return 'bg-slate-100 text-slate-700';
  };

  return (
    <section className="space-y-6">
      {/* Filtros IVIT */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200 flex flex-wrap items-center gap-3">
        <select
          value={windowType}
          onChange={(e) => onWindowChange(e.target.value as 'DAILY' | 'WEEKLY')}
          className="bg-slate-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold"
        >
          <option value="DAILY">Ventana Diaria (24h)</option>
          <option value="WEEKLY">Ventana Semanal (7d)</option>
        </select>

        <select
          value={category}
          onChange={(e) => onCategoryChange(e.target.value)}
          className="bg-slate-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold"
        >
          <option value="ALL">Todas las Categorías IVIT</option>
          <option value="ENERGIA">⚡ Energía</option>
          <option value="AGUA">💧 Agua</option>
          <option value="PLAGAS">🦟 Plagas / Dengue</option>
          <option value="SEGURIDAD">🔒 Seguridad</option>
          <option value="MOVILIDAD">🛞 Movilidad</option>
        </select>

        <input
          type="text"
          value={zone}
          onChange={(e) => onZoneChange(e.target.value)}
          placeholder="Filtrar micro-zona o municipio (ej. Itaembé, Posadas)..."
          className="flex-1 min-w-[220px] bg-slate-50 border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-medium outline-none focus:border-[#1a237e]"
        />

        <button
          onClick={() => void onApplyFilters()}
          className="bg-[#1a237e] text-white text-xs font-black px-4 py-2 rounded-xl"
        >
          Filtrar
        </button>
      </div>

      {/* Tabla IVIT */}
      <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm">
        <h2 className="text-lg font-black text-gray-900">
          Índice de Vulnerabilidad de Infraestructura (IVIT)
        </h2>
        <p className="text-xs text-gray-500 mb-4">
          Detección temprana por micro-zona / barrio y rubro crítico
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-gray-200 text-gray-400 uppercase">
                <th className="py-2.5 pr-4">Zona / Micro-zona</th>
                <th className="py-2.5 pr-4">Rubro</th>
                <th className="py-2.5 pr-4">Señales</th>
                <th className="py-2.5 pr-4">Var. Base</th>
                <th className="py-2.5 pr-4">Score</th>
                <th className="py-2.5">Nivel</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {intelligence.ivit.records.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-gray-400">
                    Aún no hay snapshots IVIT generados para este filtro.
                  </td>
                </tr>
              ) : (
                intelligence.ivit.records.map((row) => (
                  <tr key={row.id}>
                    <td className="py-3 pr-4 font-bold text-gray-900">{row.zone}</td>
                    <td className="py-3 pr-4 font-semibold text-gray-700">{row.category}</td>
                    <td className="py-3 pr-4">{row.signalCount}</td>
                    <td className="py-3 pr-4 font-mono">
                      {row.baselineVariation > 0
                        ? `+${row.baselineVariation}%`
                        : `${row.baselineVariation}%`}
                    </td>
                    <td className="py-3 pr-4 font-black text-[#1a237e]">{row.ivitScore}/100</td>
                    <td className="py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full border font-black text-[10px] ${ivitBadgeClass(
                          row.level
                        )}`}
                      >
                        {row.level}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* NLP Mercado Inverso + Liquidez Estatal */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm">
          <h2 className="text-lg font-black text-gray-900 mb-1">
            Termómetro NLP — Mercado Inverso
          </h2>
          <p className="text-xs text-gray-500 mb-4">
            Clasificación automática de urgencia y frustración por zona
          </p>

          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
            {intelligence.reverseMarketNlp.records.length === 0 ? (
              <p className="text-xs text-gray-400 py-6 text-center">
                Sin solicitudes clasificadas todavía.
              </p>
            ) : (
              intelligence.reverseMarketNlp.records.map((need) => (
                <div
                  key={need.id}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-gray-100 space-y-1.5"
                >
                  <div className="flex justify-between items-center gap-2">
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full ${sentimentBadgeClass(
                        need.sentimentLabel
                      )}`}
                    >
                      {need.sentimentLabel} • Urgencia {need.urgencyScore}/100
                    </span>
                    <span className="text-[11px] font-bold text-gray-500">{need.zone}</span>
                  </div>
                  <p className="font-bold text-sm text-gray-900">{need.title}</p>
                  <div className="flex flex-wrap gap-1">
                    {need.detectedTopics.map((topic) => (
                      <span
                        key={topic}
                        className="text-[10px] font-bold bg-white border border-gray-200 text-gray-600 px-2 py-0.5 rounded"
                      >
                        #{topic}
                      </span>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm">
          <h2 className="text-lg font-black text-gray-900 mb-1">Cruce de Liquidez Estatal</h2>
          <p className="text-xs text-gray-500 mb-4">
            Sensibilidad de consumo en ventanas de haberes públicos vs. días ordinarios
          </p>

          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
            {intelligence.stateLiquidity.records.length === 0 ? (
              <p className="text-xs text-gray-400 py-6 text-center">
                Sin snapshots de liquidez calculados todavía.
              </p>
            ) : (
              intelligence.stateLiquidity.records.map((liq) => (
                <div
                  key={liq.id}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-gray-100 flex justify-between items-center gap-3"
                >
                  <div>
                    <p className="font-black text-sm text-gray-900">{liq.municipality}</p>
                    <p className="text-[11px] text-gray-500">{liq.windowLabel}</p>
                    <p className="text-xs text-gray-600 mt-1">
                      Órdenes ventana: <strong>{liq.orderCount}</strong> • Ticket prom:{' '}
                      <strong>${liq.avgTicket.toLocaleString('es-AR')}</strong>
                    </p>
                  </div>
                  <div className="text-right">
                    <span
                      className={`text-xs font-black px-2.5 py-1 rounded-full ${
                        liq.variationVsBaseline >= 0
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {liq.variationVsBaseline >= 0
                        ? `+${liq.variationVsBaseline}%`
                        : `${liq.variationVsBaseline}%`}
                    </span>
                    <p className="text-[10px] text-gray-400 mt-1">vs. línea base</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Grafo Social Anonimizado + Distribución Espacial */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm">
          <div className="flex justify-between items-center mb-3">
            <div>
              <h2 className="text-lg font-black text-gray-900">Grafo Social Latente (Agregado)</h2>
              <p className="text-xs text-gray-500">
                Aristas detectadas por proximidad logística (sin PII)
              </p>
            </div>
            <span className="bg-blue-50 text-[#1a237e] text-xs font-black px-3 py-1 rounded-full">
              {intelligence.socialGraph.totalEdges} vínculos
            </span>
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {intelligence.socialGraph.topEdges.length === 0 ? (
              <p className="text-xs text-gray-400 py-4 text-center">
                Sin vínculos sociales registrados aún.
              </p>
            ) : (
              intelligence.socialGraph.topEdges.map((edge) => (
                <div
                  key={edge.id}
                  className="flex justify-between items-center p-2.5 rounded-xl bg-slate-50 border border-gray-100 text-xs"
                >
                  <span className="font-mono font-bold text-gray-800">
                    {edge.sourceNode} ↔ {edge.targetNode}
                  </span>
                  <span className="font-black text-[#1a237e]">Peso: {edge.weight}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm">
          <h2 className="text-lg font-black text-gray-900 mb-1">
            Clasificación Espacial de Domicilios
          </h2>
          <p className="text-xs text-gray-500 mb-4">
            Inferencia nocturna por franja horaria de entrega (Brief #057)
          </p>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-100">
              <p className="text-xs font-bold text-[#1a237e]">🏠 Residencial (HOME)</p>
              <p className="text-2xl font-black text-gray-900 mt-1">
                {intelligence.spatialAddresses.HOME_ADDRESS}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-100">
              <p className="text-xs font-bold text-amber-800">🏢 Laboral (WORK)</p>
              <p className="text-2xl font-black text-gray-900 mt-1">
                {intelligence.spatialAddresses.WORK_ADDRESS}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-100 border border-gray-200">
              <p className="text-xs font-bold text-gray-700">📍 Mixto / Otro</p>
              <p className="text-2xl font-black text-gray-900 mt-1">
                {intelligence.spatialAddresses.OTHER}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-gray-200">
              <p className="text-xs font-bold text-gray-500">⏳ Sin clasificar</p>
              <p className="text-2xl font-black text-gray-900 mt-1">
                {intelligence.spatialAddresses.UNCLASSIFIED}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}