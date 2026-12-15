// app/se-busca/components/HunterAlertsBanner.tsx
"use client";

import { useEffect, useState } from 'react';
import { API_BASE, authFetch, getAccessToken } from '../../../lib/authSession';

interface HunterPreferences {
  isActive: boolean;
  enablePriorityPush: boolean;
  enableEmailAlerts: boolean;
  emailQuotaEnabledOnServer: boolean;
}

export default function HunterAlertsBanner() {
  const [hasSession, setHasSession] = useState(false);
  const [prefs, setPrefs] = useState<HunterPreferences | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!getAccessToken()) return;
    setHasSession(true);

    const load = async () => {
      try {
        const res = await authFetch(
          `${API_BASE}/needs/hunter/preferences`,
          {},
          { redirectOnAuthFailure: false }
        );
        if (res.ok) {
          setPrefs(await res.json());
        }
      } catch {
        // Silencioso si falla red
      }
    };
    void load();
  }, []);

  if (!hasSession) return null;

  const isPushOn = Boolean(prefs?.isActive && prefs?.enablePriorityPush);

  const handleTogglePriorityPush = async () => {
    setSaving(true);
    setNotice(null);
    try {
      const nextPush = !isPushOn;
      const res = await authFetch(`${API_BASE}/needs/hunter/preferences`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enablePriorityPush: nextPush,
          enableEmailAlerts: Boolean(prefs?.enableEmailAlerts),
          categoryIds: [],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.preferences) {
        setPrefs(data.preferences);
        setNotice(
          nextPush
            ? 'Alertas prioritarias activadas: te avisamos por notificación apenas entren pedidos nuevos.'
            : 'Alertas prioritarias pausadas.'
        );
      } else {
        setNotice(data.error || 'No pudimos guardar tus preferencias.');
      }
    } catch {
      setNotice('Error de conexión al actualizar alertas.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-indigo-50/80 border border-indigo-200 rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span className="text-xs font-black uppercase tracking-wider text-[#1a237e] bg-white px-2.5 py-0.5 rounded-full border border-indigo-200">
            🎯 Modo Cazador de Ofertas
          </span>
          {isPushOn && (
            <span className="text-[11px] font-black text-emerald-700">● Activo</span>
          )}
        </div>
        <p className="text-xs sm:text-sm font-semibold text-slate-700">
          ¿Vendés en Posadas o Misiones? Recibí alertas instantáneas en tu campana y Web Push (costo
          $0) cuando publiquen pedidos nuevos para responder primero.
        </p>
        {notice && <p className="text-xs font-bold text-[#1a237e]">{notice}</p>}
      </div>

      <button
        type="button"
        disabled={saving}
        onClick={() => void handleTogglePriorityPush()}
        className={`shrink-0 px-4 py-2.5 rounded-xl font-black text-xs transition-colors disabled:opacity-50 ${
          isPushOn
            ? 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
            : 'bg-[#1a237e] text-white hover:bg-[#121858] shadow-xs'
        }`}
      >
        {saving
          ? 'Guardando...'
          : isPushOn
            ? 'Pausar alertas prioritarias'
            : 'Activar alertas prioritarias'}
      </button>
    </section>
  );
}