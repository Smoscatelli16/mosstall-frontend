// src/app/register/page.tsx
"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Script from 'next/script';
import {
  API_BASE,
  getEmailTypoSuggestion,
  getSupabaseClient,
  saveSession,
} from '../../lib/authSession';

declare global {
  interface Window {
    onTurnstileSuccess: (token: string) => void;
  }
}

const RESEND_COOLDOWN_SECONDS = 60;

export default function RegisterPage() {
  const [step, setStep] = useState<1 | 2>(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isResendingOtp, setIsResendingOtp] = useState(false);
  const [message, setMessage] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [otp, setOtp] = useState('');

  // UX: Controladores
  const [showPassword, setShowPassword] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [simulatedOtpCode, setSimulatedOtpCode] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  const emailSuggestion = getEmailTypoSuggestion(email);
  const normalizedEmail = email.trim().toLowerCase();

  const calculateAge = (dateStr: string): number => {
    if (!dateStr) return 0;
    const birthObj = new Date(dateStr);
    const today = new Date();
    let age = today.getFullYear() - birthObj.getFullYear();
    const monthDiff = today.getMonth() - birthObj.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthObj.getDate())) {
      age--;
    }
    return age;
  };

  const calculatedAge = calculateAge(birthDate);
  const isAdult = calculatedAge >= 18;

  useEffect(() => {
    window.onTurnstileSuccess = (token: string) => {
      setTurnstileToken(token);
    };
  }, []);

  // Contador visual de cooldown de 60 segundos para reenvío de OTP
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const syncCooldownFrom429 = (errorText?: string) => {
    const match = typeof errorText === 'string' ? errorText.match(/(\d+)\s*seg/i) : null;
    if (match) {
      const secs = parseInt(match[1], 10);
      if (Number.isFinite(secs) && secs > 0) {
        setResendCooldown(Math.min(secs, RESEND_COOLDOWN_SECONDS));
        return;
      }
    }
    setResendCooldown(RESEND_COOLDOWN_SECONDS);
  };

  // TASK 61A.1: Registro rápido con Google usando redirectTo dinámico
  const handleGoogleSignUp = async () => {
    try {
      setIsLoading(true);
      setMessage('');
      const supabase = getSupabaseClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) throw error;
    } catch (error: any) {
      setMessage(`Error con Google: ${error.message}`);
      setIsLoading(false);
    }
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value;
    val = val.replace(/\D/g, '');
    if (val.startsWith('0')) val = val.substring(1);
    if (val.startsWith('9')) val = val.substring(1);
    if (val.startsWith('15')) val = val.substring(2);
    setPhone(val);
  };

  const handleNextStep = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setIsSuccess(false);

    if (!name || !normalizedEmail || !password || !phone || !birthDate) {
      setMessage('Todos los campos son obligatorios para operar de forma segura.');
      return;
    }

    if (!isAdult) {
      setMessage('Debes ser mayor de 18 años para operar en Mission Vende.');
      return;
    }

    if (!termsAccepted) {
      setMessage('Debes aceptar los Términos y Condiciones para continuar.');
      return;
    }

    if (!turnstileToken) {
      setMessage('Verificando seguridad... por favor aguardá un momento.');
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE}/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: normalizedEmail,
          phone: `+54${phone}`,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        if (data.devOtp) {
          setSimulatedOtpCode(data.devOtp);
          setOtp(data.devOtp);
        } else {
          setSimulatedOtpCode(null);
          setOtp('');
        }
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
        setStep(2);
      } else {
        if (response.status === 429) {
          syncCooldownFrom429(data.error);
        }
        setMessage(`Error: ${data.error || 'No se pudo enviar el código de verificación.'}`);
      }
    } catch {
      setMessage('Error: No se pudo conectar con el servidor.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || isResendingOtp) return;

    setMessage('');
    setIsSuccess(false);
    setIsResendingOtp(true);

    try {
      const response = await fetch(`${API_BASE}/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: normalizedEmail,
          phone: `+54${phone}`,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        if (data.devOtp) {
          setSimulatedOtpCode(data.devOtp);
          setOtp(data.devOtp);
        } else {
          setSimulatedOtpCode(null);
          setOtp('');
        }
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
        setIsSuccess(true);
        setMessage('Te enviamos un nuevo código de 6 dígitos a tu correo electrónico.');
      } else {
        if (response.status === 429) {
          syncCooldownFrom429(data.error);
        }
        setIsSuccess(false);
        setMessage(`Error: ${data.error || 'No se pudo reenviar el código.'}`);
      }
    } catch {
      setIsSuccess(false);
      setMessage('Error: No se pudo conectar con el servidor.');
    } finally {
      setIsResendingOtp(false);
    }
  };

  // HOTFIX #069B: Verificación OTP por correo + registro y sesión inmediata
  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setIsSuccess(false);

    if (otp.length !== 6) {
      setMessage('El código de verificación debe tener 6 dígitos.');
      return;
    }

    setIsLoading(true);

    try {
      const verifyResponse = await fetch(`${API_BASE}/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: normalizedEmail,
          code: otp,
        }),
      });

      const verifyData = await verifyResponse.json().catch(() => ({}));

      if (!verifyResponse.ok) {
        setIsSuccess(false);
        setMessage(`Error: ${verifyData.error || 'El código ingresado no es válido o expiró.'}`);
        setIsLoading(false);
        return;
      }

      const registerResponse = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: normalizedEmail,
          name: name.trim(),
          password,
          phone: `+54${phone}`,
          otp,
          termsAccepted,
          turnstileToken,
          birthDate,
        }),
      });

      const registerData = await registerResponse.json().catch(() => ({}));

      if (registerResponse.ok) {
        setIsSuccess(true);
        setMessage(
          `¡Bienvenido a Mission Vende, ${registerData.user?.name || name}! Ingresando a la plataforma...`
        );

        if (registerData.token) {
          saveSession({
            token: registerData.token,
            refreshToken: registerData.refreshToken,
            user: registerData.user,
          });
        }

        setTimeout(() => {
          window.location.assign('/');
        }, 900);
      } else {
        setIsSuccess(false);
        setMessage(`Error: ${registerData.error || 'No se pudo completar el registro.'}`);
        setIsLoading(false);
      }
    } catch {
      setMessage('Error: No se pudo conectar con el servidor.');
      setIsLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 text-gray-900 font-sans p-4 py-12">
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer />

      <div className="w-full max-w-md rounded-4xl bg-white p-8 md:p-10 shadow-xl border border-gray-100 relative">
        {step === 2 && (
          <button
            type="button"
            onClick={() => {
              setStep(1);
              setMessage('');
            }}
            className="absolute top-6 left-6 md:top-8 md:left-8 flex items-center text-sm font-bold text-gray-400 hover:text-[#1a237e] transition-colors"
          >
            ← Volver
          </button>
        )}

        <div className="flex flex-col items-center justify-center text-center mb-8">
          <Image
            src="/isologo-color.png"
            alt="Mission Vende"
            width={120}
            height={120}
            className={`w-[100px] md:w-[120px] h-auto object-contain mb-6 ${
              step === 2 ? 'mt-4' : ''
            }`}
            priority
          />
          <h1 className="text-3xl font-black text-gray-900 tracking-tight mb-2">
            {step === 1 ? 'Crear tu cuenta' : 'Verificá tu correo'}
          </h1>
          <p className="text-gray-500 font-medium leading-tight">
            {step === 1
              ? 'Únete a Mission Vende y opera seguro'
              : 'Ingresá el código de 6 dígitos que enviamos a tu email.'}
          </p>
        </div>

        {step === 1 && (
          <form onSubmit={handleNextStep} className="space-y-4 animate-in fade-in zoom-in duration-300">
            {/* Vía rápida destacada: Google OAuth */}
            <button
              type="button"
              onClick={handleGoogleSignUp}
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-3 bg-white border-2 border-slate-200 hover:border-[#1a237e]/40 text-gray-800 font-bold py-3.5 rounded-xl hover:bg-slate-50 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
              Continuar con Google
            </button>

            <div className="flex items-center gap-3 my-4">
              <hr className="w-full border-gray-200" />
              <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                O REGISTRO MANUAL
              </span>
              <hr className="w-full border-gray-200" />
            </div>

            <div>
              <label htmlFor="name" className="mb-1 block text-sm font-bold text-gray-700">
                Nombre y Apellido
              </label>
              <input
                type="text"
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isLoading}
                className="w-full rounded-xl border border-gray-200 bg-slate-50 p-3.5 text-gray-900 placeholder-gray-400 focus:border-[#1a237e] focus:ring-2 outline-none transition-all"
                placeholder="Juan Pérez"
                required
              />
            </div>

            <div>
              <label htmlFor="birthDate" className="mb-1 block text-sm font-bold text-gray-700">
                Fecha de Nacimiento (+18)
              </label>
              <input
                type="date"
                id="birthDate"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                disabled={isLoading}
                className="w-full rounded-xl border border-gray-200 bg-slate-50 p-3.5 text-gray-900 focus:border-[#1a237e] focus:ring-2 outline-none transition-all"
                required
              />
              {birthDate && !isAdult && (
                <p className="text-xs font-bold text-red-600 mt-1.5 flex items-center gap-1">
                  ⚠️ Debes ser mayor de 18 años para operar (Edad detectada: {calculatedAge} años).
                </p>
              )}
            </div>

            <div>
              <label htmlFor="phone" className="mb-1 block text-sm font-bold text-gray-700">
                Teléfono Celular (contacto y envíos)
              </label>
              <div className="flex items-stretch shadow-sm rounded-xl">
                <span className="inline-flex items-center justify-center px-4 rounded-l-xl border border-r-0 border-gray-200 bg-gray-100 text-gray-600 font-black text-sm select-none shrink-0 whitespace-nowrap">
                  🇦🇷 +54
                </span>
                <input
                  type="tel"
                  id="phone"
                  value={phone}
                  onChange={handlePhoneChange}
                  disabled={isLoading}
                  className="w-full rounded-r-xl border border-gray-200 bg-slate-50 p-3.5 text-gray-900 placeholder-gray-400 focus:border-[#1a237e] focus:ring-2 outline-none transition-all"
                  placeholder="Cód. Área + Nro sin 15 (Ej: 3764123456)"
                  required
                />
              </div>
              <p className="text-[11px] text-gray-500 font-medium mt-1">
                Se usa para coordinar entregas con Neo Mandados. El código de seguridad llegará a tu
                correo electrónico.
              </p>
            </div>

            <div>
              <label htmlFor="email" className="mb-1 block text-sm font-bold text-gray-700">
                Correo Electrónico
              </label>
              <input
                type="email"
                id="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
                className="w-full rounded-xl border border-gray-200 bg-slate-50 p-3.5 text-gray-900 placeholder-gray-400 focus:border-[#1a237e] focus:ring-2 outline-none transition-all"
                placeholder="nombre@ejemplo.com"
                required
              />
              {emailSuggestion && (
                <button
                  type="button"
                  onClick={() => setEmail(emailSuggestion)}
                  className="mt-1.5 text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-3 py-1.5 rounded-lg transition-colors text-left w-full"
                >
                  ¿Quisiste decir <span className="underline">{emailSuggestion}</span>? Tocá para
                  corregir
                </button>
              )}
            </div>

            <div>
              <label htmlFor="password" className="mb-1 block text-sm font-bold text-gray-700">
                Contraseña
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading}
                  className="w-full rounded-xl border border-gray-200 bg-slate-50 p-3.5 pr-12 text-gray-900 placeholder-gray-400 focus:border-[#1a237e] focus:ring-2 outline-none transition-all"
                  placeholder="••••••••"
                  required
                />
                {/* Botón siempre visible independientemente del foco (Task 61A.4) */}
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-500 hover:text-[#1a237e] hover:bg-slate-200/60 transition-colors"
                >
                  {showPassword ? (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88"
                      />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-start gap-3 mt-4 mb-2">
              <input
                type="checkbox"
                id="terms"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-1 h-5 w-5 rounded border-gray-300 text-[#1a237e] focus:ring-[#1a237e] transition-colors cursor-pointer"
              />
              <label
                htmlFor="terms"
                className="text-sm text-gray-600 font-medium leading-tight cursor-pointer"
              >
                Declaro que soy mayor de 18 años y acepto los{' '}
                <Link
                  href="/terminos"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#1a237e] font-bold hover:underline"
                >
                  Términos y Condiciones
                </Link>{' '}
                de Mission Vende.
              </label>
            </div>

            <div
              className="cf-turnstile flex justify-center mt-2"
              data-sitekey={
                process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '1x00000000000000000000AA'
              }
              data-callback="onTurnstileSuccess"
            />

            <button
              type="submit"
              disabled={isLoading || !turnstileToken || !birthDate || !isAdult || !termsAccepted}
              className="w-full rounded-xl px-5 py-4 text-center font-black text-white text-lg transition-all transform mt-2 bg-[#1a237e] hover:bg-[#121858] hover:-translate-y-0.5 shadow-lg disabled:bg-gray-400 disabled:hover:translate-y-0 disabled:shadow-none"
            >
              {isLoading ? 'Enviando código...' : 'Siguiente: Verificar correo ➜'}
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleFinalSubmit} className="space-y-6 animate-in slide-in-from-right duration-300">
            {simulatedOtpCode ? (
              <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-4 text-center relative shadow-sm">
                <span className="inline-block bg-indigo-600 text-white text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full mb-2">
                  MODO SIMULACIÓN ACTIVADO
                </span>
                <p className="text-sm font-bold text-[#1a237e]">Código OTP generado para pruebas:</p>
                <div className="flex items-center justify-center gap-2 mt-2">
                  <span className="text-2xl font-black text-indigo-900 tracking-widest bg-white px-4 py-1.5 rounded-xl border border-indigo-100 shadow-inner">
                    {simulatedOtpCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOtp(simulatedOtpCode)}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-3 py-2.5 rounded-xl transition-colors shadow-sm active:scale-95"
                  >
                    Re-llenar ⚡
                  </button>
                </div>
                <p className="text-xs text-indigo-600 mt-2 font-medium">
                  El código se cargó automáticamente en la casilla inferior.
                </p>
              </div>
            ) : (
              <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-center relative">
                <p className="text-sm font-bold text-[#1a237e]">
                  Te enviamos un código de 6 dígitos a tu correo electrónico:
                </p>
                <p className="text-base font-black text-gray-900 mt-1 break-all">
                  📧 {normalizedEmail}
                </p>
                <p className="text-xs text-slate-600 font-medium mt-2">
                  Si no lo ves en tu bandeja principal, revisá la carpeta de{' '}
                  <span className="font-bold">Spam / Correo no deseado</span>.
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                    setMessage('');
                  }}
                  className="text-xs font-bold text-gray-500 hover:text-[#1a237e] underline underline-offset-2 mt-3 block w-full transition-colors"
                >
                  ¿Correo incorrecto? Modificar datos
                </button>
              </div>
            )}

            <div>
              <label className="block text-center text-sm font-bold text-gray-700 mb-2 uppercase tracking-widest">
                Código OTP (6 dígitos)
              </label>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                disabled={isLoading}
                className="w-full rounded-xl border-2 border-gray-200 bg-slate-50 p-4 text-gray-900 text-3xl text-center font-black tracking-[0.5em] focus:border-[#1a237e] focus:ring-4 focus:ring-[#1a237e]/20 outline-none transition-all"
                placeholder="000000"
                required
              />
            </div>

            <button
              type="submit"
              disabled={isLoading || otp.length !== 6}
              className={`w-full rounded-xl px-5 py-4 text-center font-black text-white text-lg transition-all transform mt-2 ${
                isLoading || otp.length !== 6
                  ? 'bg-gray-400 cursor-not-allowed'
                  : 'bg-[#1a237e] hover:bg-[#121858] hover:-translate-y-0.5 shadow-lg'
              }`}
            >
              {isLoading ? 'Verificando y Creando...' : 'Confirmar Registro ✅'}
            </button>

            <button
              type="button"
              onClick={handleResendOtp}
              disabled={isLoading || isResendingOtp || resendCooldown > 0}
              className="w-full text-center text-sm font-bold text-[#1a237e] hover:underline disabled:opacity-50 disabled:no-underline"
            >
              {isResendingOtp
                ? 'Enviando nuevo código...'
                : resendCooldown > 0
                  ? `Reenviar código en ${resendCooldown}s`
                  : '¿Expiró o no llegó? Reenviar código 🔄'}
            </button>
          </form>
        )}

        {message && (
          <div
            className={`mt-6 p-4 rounded-xl text-center text-sm font-bold animate-in fade-in duration-300 ${
              isSuccess
                ? 'bg-green-50 text-green-700 border border-green-100'
                : 'bg-red-50 text-[#d50000] border border-red-100'
            }`}
          >
            {message}
          </div>
        )}

        {step === 1 && (
          <div className="mt-8 pt-6 text-center border-t border-gray-50">
            <p className="text-sm text-gray-500 font-medium">
              ¿Ya tenés una cuenta?{' '}
              <Link
                href="/login"
                className="font-bold text-[#1a237e] hover:text-[#d50000] transition-colors underline-offset-2 hover:underline"
              >
                Iniciá sesión acá
              </Link>
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
