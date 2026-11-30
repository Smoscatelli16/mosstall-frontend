// src/app/auth/verify-email/page.tsx
"use client";

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { API_BASE, getStoredUser, saveSession } from '../../../lib/authSession';

export default function VerifyEmailPage() {
  const router = useRouter();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Confirmando tu correo electrónico...');
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    const verify = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const token = params.get('token');

        if (!token) {
          setStatus('error');
          setMessage('Enlace de verificación incompleto.');
          return;
        }

        const res = await fetch(
          `${API_BASE}/auth/verify-email?token=${encodeURIComponent(token)}`
        );
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || 'No se pudo confirmar tu correo.');
        }

        const storedUser = getStoredUser();
        if (storedUser) {
          saveSession({ user: { ...storedUser, isEmailVerified: true } });
        }

        setStatus('success');
        setMessage(data.message || '¡Correo confirmado con éxito!');
      } catch (err: any) {
        setStatus('error');
        setMessage(err?.message || 'Error al verificar tu correo electrónico.');
      }
    };

    void verify();
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 text-gray-900 font-sans p-4">
      <div className="w-full max-w-md rounded-4xl bg-white p-10 shadow-xl border border-gray-100 text-center space-y-4">
        <div className="text-5xl">
          {status === 'loading' ? '⏳' : status === 'success' ? '✅' : '⚠️'}
        </div>
        <h1 className="text-2xl font-black text-gray-900">
          {status === 'loading'
            ? 'Verificando correo'
            : status === 'success'
              ? '¡Cuenta verificada!'
              : 'Enlace inválido'}
        </h1>
        <p className="text-sm font-medium text-slate-600">{message}</p>
        {status !== 'loading' && (
          <button
            type="button"
            onClick={() => router.push('/')}
            className="w-full bg-[#1a237e] hover:bg-[#121858] text-white font-black py-3 rounded-xl text-sm transition-colors"
          >
            Ir a Mission Vende
          </button>
        )}
      </div>
    </main>
  );
}