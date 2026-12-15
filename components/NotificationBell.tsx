// components/NotificationBell.tsx
"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { API_BASE, authFetch, getAccessToken } from '../lib/authSession';

interface InAppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

const urlBase64ToUint8Array = (base64String: string): Uint8Array => {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
};

export default function NotificationBell() {
  const router = useRouter();
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pushSupported, setPushSupported] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushNotice, setPushNotice] = useState<string | null>(null);

  const fetchNotifications = useCallback(async () => {
    if (!getAccessToken()) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;

    try {
      const res = await authFetch(
        `${API_BASE}/notifications?limit=15`,
        {},
        { redirectOnAuthFailure: false }
      );
      if (!res.ok) return;
      const data = await res.json();
      setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
      setUnreadCount(Number(data.unreadCount || 0));
    } catch {
      // Fallo silencioso de red
    }
  }, []);

  useEffect(() => {
    void fetchNotifications();

    const interval = setInterval(() => {
      void fetchNotifications();
    }, 45_000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void fetchNotifications();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [fetchNotifications]);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window
    ) {
      setPushSupported(true);
      navigator.serviceWorker
        .getRegistration('/sw.js')
        .then((reg) => reg?.pushManager.getSubscription())
        .then((sub) => setPushSubscribed(Boolean(sub)))
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleEnablePush = async () => {
    if (!pushSupported || pushBusy) return;
    setPushBusy(true);
    setPushNotice(null);

    try {
      const keyRes = await fetch(`${API_BASE}/notifications/vapid-public-key`);
      const keyData = await keyRes.json().catch(() => ({}));
      if (!keyRes.ok || !keyData.enabled || !keyData.publicKey) {
        setPushNotice('Las alertas Push del navegador todavía no están habilitadas en el servidor.');
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setPushNotice('Permiso de notificaciones denegado en este navegador.');
        return;
      }

      const registration = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyData.publicKey) as unknown as BufferSource,
      });

      const subJson = subscription.toJSON();
      const saveRes = await authFetch(`${API_BASE}/notifications/push/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endpoint: subJson.endpoint,
          keys: subJson.keys,
        }),
      });

      if (saveRes.ok) {
        setPushSubscribed(true);
        setPushNotice('Alertas Push activadas en este dispositivo.');
      } else {
        setPushNotice('No se pudo guardar la suscripción Push.');
      }
    } catch {
      setPushNotice('No pudimos activar las alertas Push en este navegador.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleOpenNotification = async (item: InAppNotification) => {
    setIsOpen(false);
    if (!item.readAt) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, readAt: new Date().toISOString() } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      void authFetch(
        `${API_BASE}/notifications/${encodeURIComponent(item.id)}/read`,
        { method: 'PATCH' },
        { redirectOnAuthFailure: false }
      );
    }
    if (item.link && item.link.startsWith('/')) {
      router.push(item.link);
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt || new Date().toISOString() })));
    setUnreadCount(0);
    await authFetch(
      `${API_BASE}/notifications/read-all`,
      { method: 'PATCH' },
      { redirectOnAuthFailure: false }
    ).catch(() => {});
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => {
          const next = !isOpen;
          setIsOpen(next);
          if (next) void fetchNotifications();
        }}
        aria-label="Notificaciones"
        className="relative h-9 w-9 rounded-full bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-[#1a237e] flex items-center justify-center transition-colors"
      >
        <span className="text-base leading-none">🔔</span>
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#d50000] text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden z-1000 animate-in fade-in zoom-in-95 duration-150">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-slate-800">
              Notificaciones
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void handleMarkAllRead()}
                className="text-[11px] font-bold text-[#1a237e] hover:underline"
              >
                Marcar todo leído
              </button>
            )}
          </div>

          {pushSupported && !pushSubscribed && (
            <div className="px-4 py-2.5 bg-indigo-50/80 border-b border-indigo-100 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-700">
                Recibí avisos al instante en este dispositivo
              </span>
              <button
                type="button"
                onClick={() => void handleEnablePush()}
                disabled={pushBusy}
                className="shrink-0 bg-[#1a237e] hover:bg-[#121858] disabled:opacity-50 text-white text-[11px] font-black px-2.5 py-1 rounded-lg"
              >
                {pushBusy ? '...' : 'Activar Push'}
              </button>
            </div>
          )}

          {pushNotice && (
            <p className="px-4 py-2 text-[11px] font-semibold text-slate-600 bg-slate-50 border-b border-slate-100">
              {pushNotice}
            </p>
          )}

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {notifications.length === 0 ? (
              <p className="text-center text-xs text-slate-400 font-semibold py-8">
                Sin notificaciones por el momento.
              </p>
            ) : (
              notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void handleOpenNotification(item)}
                  className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                    !item.readAt ? 'bg-blue-50/40' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-black text-slate-900 leading-snug">{item.title}</p>
                    {!item.readAt && (
                      <span className="w-2 h-2 rounded-full bg-[#1a237e] shrink-0 mt-1" />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 font-medium mt-0.5 line-clamp-2">
                    {item.body}
                  </p>
                  <span className="text-[10px] text-slate-400 font-semibold mt-1 block">
                    {new Date(item.createdAt).toLocaleString('es-AR', {
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}