// app/auth/callback/page.tsx
"use client";

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { API_BASE, getSupabaseClient, saveSession } from '../../../lib/authSession';

export default function AuthCallbackPage() {
  const router = useRouter();
  const [status, setStatus] = useState('Procesando autenticación con Google...');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const processedRef = useRef(false);

  useEffect(() => {
    if (processedRef.current) return;
    processedRef.current = true;

    const supabase = getSupabaseClient();

    const syncWithBackend = async (supabaseAccessToken: string) => {
      setStatus('Sincronizando tu cuenta con Mission Vende...');

      const res = await fetch(`${API_BASE}/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ supabaseAccessToken }),
      });

      const data = await res.json();
      if (!res.ok || !data.token) {
        throw new Error(data.error || 'No se pudo validar tu cuenta con el servidor.');
      }

      const isProfileComplete =
        typeof data.isProfileComplete === 'boolean'
          ? data.isProfileComplete
          : Boolean(data.user?.isProfileComplete);

      saveSession({
        token: data.token,
        refreshToken: data.refreshToken,
        user: {
          ...data.user,
          isProfileComplete,
        },
      });

      if (!isProfileComplete) {
        setStatus('¡Cuenta conectada! Completá tus datos operativos para continuar...');
        window.location.assign('/onboarding/profile');
      } else {
        setStatus('¡Listo! Ingresando a Mission Vende...');
        window.location.assign('/');
      }
    };

    const handleAuthCallback = async () => {
      try {
        const url = new URL(window.location.href);
        const oauthError =
          url.searchParams.get('error_description') || url.searchParams.get('error');
        if (oauthError) {
          throw new Error(decodeURIComponent(oauthError));
        }

        // 1. Flujo PKCE (?code=...)
        const authCode = url.searchParams.get('code');
        if (authCode) {
          const { data: exchanged, error: exchangeError } =
            await supabase.auth.exchangeCodeForSession(authCode);
          if (exchangeError) throw exchangeError;
          if (exchanged?.session?.access_token) {
            await syncWithBackend(exchanged.session.access_token);
            return;
          }
        }

        // 2. Flujo Implicit / Hash (#access_token=...)
        if (window.location.hash && window.location.hash.includes('access_token=')) {
          const hashParams = new URLSearchParams(window.location.hash.substring(1));
          const hashAccessToken = hashParams.get('access_token');
          const hashRefreshToken = hashParams.get('refresh_token');

          if (hashAccessToken) {
            if (hashRefreshToken) {
              await supabase.auth
                .setSession({
                  access_token: hashAccessToken,
                  refresh_token: hashRefreshToken,
                })
                .catch(() => {});
            }
            await syncWithBackend(hashAccessToken);
            return;
          }
        }

        // 3. Sesión ya detectada por el cliente de Supabase
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        if (session?.access_token) {
          await syncWithBackend(session.access_token);
          return;
        }

        // 4. Escucha de respaldo por evento asíncrono
        const { data: authListener } = supabase.auth.onAuthStateChange(
          (_event: AuthChangeEvent, nextSession: Session | null) => {
            if (nextSession?.access_token) {
              authListener.subscription.unsubscribe();
              void syncWithBackend(nextSession.access_token).catch((err: any) => {
                setErrorMsg(err?.message || 'Error al sincronizar sesión con Google.');
              });
            }
          }
        );

        setTimeout(() => {
          authListener.subscription.unsubscribe();
          setErrorMsg('No se recibió respuesta válida de Google. Intentá iniciar sesión nuevamente.');
        }, 8000);
      } catch (err: any) {
        console.error('Error en callback OAuth:', err);
        setErrorMsg(err?.message || 'Error al procesar el inicio de sesión con Google.');
      }
    };

    void handleAuthCallback();
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 text-gray-900 font-sans p-4">
      <div className="w-full max-w-md rounded-4xl bg-white p-10 shadow-xl border border-gray-100 text-center">
        {!errorMsg ? (
          <>
            <div className="flex justify-center mb-6">
              <svg
                className="animate-spin h-10 w-10 text-[#1a237e]"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
            </div>
            <h1 className="text-xl font-black text-gray-900 tracking-tight mb-2">
              Conectando tu cuenta
            </h1>
            <p className="text-[#1a237e] font-bold text-sm animate-pulse">{status}</p>
          </>
        ) : (
          <div className="space-y-4">
            <div className="text-4xl">⚠️</div>
            <h1 className="text-xl font-black text-gray-900">No pudimos completar el acceso</h1>
            <p className="text-sm font-semibold text-[#d50000] bg-red-50 border border-red-100 rounded-xl p-3">
              {errorMsg}
            </p>
            <button
              type="button"
              onClick={() => router.push('/login')}
              className="w-full bg-[#1a237e] hover:bg-[#121858] text-white font-black py-3 rounded-xl text-sm transition-colors"
            >
              Volver a Iniciar Sesión
            </button>
          </div>
        )}
      </div>
    </main>
  );
}