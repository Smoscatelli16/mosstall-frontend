// app/onboarding/profile/page.tsx
"use client";

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { API_BASE, authFetch, getAccessToken, saveSession } from '../../../lib/authSession';

export default function OnboardingProfilePage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const [nextPath, setNextPath] = useState<string>('/');

  const [phone, setPhone] = useState('');
  const [dni, setDni] = useState('');
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [city, setCity] = useState('Posadas');
  const [province, setProvince] = useState('Misiones');
  const [zipCode, setZipCode] = useState('');
  const [reference, setReference] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [hasExistingAddress, setHasExistingAddress] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const next = params.get('next');
    if (next && next.startsWith('/')) {
      setNextPath(next);
    }

    const loadCurrentData = async () => {
      const token = getAccessToken();
      if (!token) {
        router.replace('/login');
        return;
      }

      try {
        const res = await authFetch(`${API_BASE}/user/me`);
        if (res.ok) {
          const me = await res.json();
          if (me.isProfileComplete) {
            router.replace(next && next.startsWith('/') ? next : '/');
            return;
          }
          if (me.phone) {
            setPhone(String(me.phone).replace(/^\+?54/, '').replace(/\D/g, ''));
          }
          if (me.dni) {
            setDni(String(me.dni).replace(/\D/g, ''));
          }
          if (me.primaryAddress) {
            setHasExistingAddress(true);
            setStreet(me.primaryAddress.street || '');
            setNumber(me.primaryAddress.number || '');
            setCity(me.primaryAddress.city || 'Posadas');
            setProvince(me.primaryAddress.province || 'Misiones');
            setZipCode(me.primaryAddress.zipCode || '');
            setReference(me.primaryAddress.reference || '');
            if (me.primaryAddress.latitude && me.primaryAddress.longitude) {
              setLatitude(me.primaryAddress.latitude);
              setLongitude(me.primaryAddress.longitude);
            }
          }
        }
      } catch {
        setError('No pudimos cargar tus datos actuales. Podés completarlos abajo.');
      } finally {
        setLoading(false);
      }
    };

    void loadCurrentData();
  }, [router]);

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.replace(/\D/g, '');
    if (val.startsWith('0')) val = val.substring(1);
    if (val.startsWith('9') && val.length > 10) val = val.substring(1);
    if (val.startsWith('15')) val = val.substring(2);
    if (val.length <= 11) setPhone(val);
  };

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      setError('Tu navegador no soporta geolocalización GPS.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude);
        setLongitude(pos.coords.longitude);
        setLocating(false);
      },
      () => {
        setError('No pudimos obtener tu ubicación GPS. Podés guardar igual con tu dirección escrita.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10 || cleanPhone.length > 11) {
      setError('Ingresá un WhatsApp argentino válido (ej: 3764123456).');
      return;
    }

    const cleanDni = dni.replace(/\D/g, '');
    if (cleanDni.length < 7 || cleanDni.length > 8) {
      setError('El DNI debe tener entre 7 y 8 dígitos numéricos (sin puntos).');
      return;
    }

    if (!hasExistingAddress && !street.trim()) {
      setError('Ingresá la calle o barrio de tu dirección principal.');
      return;
    }

    setSaving(true);
    try {
      const res = await authFetch(`${API_BASE}/user/onboarding-profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: `+54${cleanPhone}`,
          dni: cleanDni,
          street: street.trim() || undefined,
          number: number.trim() || undefined,
          city: city.trim() || 'Posadas',
          province: province.trim() || 'Misiones',
          zipCode: zipCode.trim() || undefined,
          reference: reference.trim() || undefined,
          latitude,
          longitude,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudieron guardar tus datos.');
        setSaving(false);
        return;
      }

      if (data.user) {
        saveSession({ user: { ...data.user, isProfileComplete: true } });
      }

      window.location.assign(nextPath || '/');
    } catch {
      setError('Error de conexión al guardar tu perfil.');
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <p className="text-[#1a237e] font-bold animate-pulse">Preparando tu perfil operativo...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 py-8 px-4 font-sans flex items-center justify-center">
      <div className="w-full max-w-lg bg-white rounded-4xl p-7 md:p-9 shadow-xl border border-slate-100">
        <div className="flex flex-col items-center text-center mb-6">
          <Image
            src="/isologo-color.png"
            alt="Mission Vende"
            width={110}
            height={110}
            className="w-[96px] h-auto object-contain mb-4"
            priority
          />
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Completá tus datos para operar en Mission Vende
          </h1>
          <p className="text-sm text-slate-500 font-medium mt-1.5">
            Solo te pedimos estos 3 datos una vez para habilitar compras protegidas, envíos con Neo
            Mandados y apertura de tiendas.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Teléfono / WhatsApp */}
          <div>
            <label htmlFor="phone" className="mb-1 block text-xs font-bold text-slate-600 uppercase tracking-wider">
              Teléfono / WhatsApp
            </label>
            <div className="flex items-stretch rounded-xl">
              <span className="inline-flex items-center px-3.5 rounded-l-xl border border-r-0 border-slate-200 bg-slate-100 text-slate-700 font-black text-sm shrink-0">
                🇦🇷 +54
              </span>
              <input
                id="phone"
                type="tel"
                value={phone}
                onChange={handlePhoneChange}
                placeholder="3764123456 (sin 0 ni 15)"
                required
                className="w-full rounded-r-xl border border-slate-200 bg-slate-50 p-3.5 text-slate-900 font-semibold focus:border-[#1a237e] focus:ring-2 focus:ring-[#1a237e]/20 outline-none"
              />
            </div>
          </div>

          {/* DNI */}
          <div>
            <label htmlFor="dni" className="mb-1 block text-xs font-bold text-slate-600 uppercase tracking-wider">
              DNI (Sin puntos)
            </label>
            <input
              id="dni"
              type="text"
              inputMode="numeric"
              maxLength={8}
              value={dni}
              onChange={(e) => setDni(e.target.value.replace(/\D/g, ''))}
              placeholder="Ej: 40123456"
              required
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-slate-900 font-semibold focus:border-[#1a237e] focus:ring-2 focus:ring-[#1a237e]/20 outline-none"
            />
          </div>

          {/* Dirección Principal */}
          <div className="pt-2 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-[#1a237e] uppercase tracking-wider">
                Dirección Principal
              </span>
              <button
                type="button"
                onClick={handleCaptureGps}
                disabled={locating}
                className="text-xs font-bold text-[#1a237e] bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
              >
                {locating
                  ? 'Ubicando...'
                  : latitude && longitude
                    ? '📍 GPS guardado ✓'
                    : '📍 Usar mi GPS (Opcional)'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-500">Ciudad</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 font-semibold focus:border-[#1a237e] outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-500">Provincia</label>
                <input
                  type="text"
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 font-semibold focus:border-[#1a237e] outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="mb-1 block text-xs font-bold text-slate-500">Calle / Barrio</label>
                <input
                  type="text"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="Ej: Av. Uruguay"
                  required={!hasExistingAddress}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 font-semibold focus:border-[#1a237e] outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-500">Altura</label>
                <input
                  type="text"
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  placeholder="Ej: 2450"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 font-semibold focus:border-[#1a237e] outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-500">Cód. Postal</label>
                <input
                  type="text"
                  value={zipCode}
                  onChange={(e) => setZipCode(e.target.value)}
                  placeholder="3300"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 font-semibold focus:border-[#1a237e] outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-slate-500">
                  Referencia (piso, depto, portón)
                </label>
                <input
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="Ej: Casa rejas negras, timbre 2"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 font-semibold focus:border-[#1a237e] outline-none"
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-[#d50000] text-center">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-[#1a237e] hover:bg-[#121858] disabled:bg-slate-400 text-white font-black py-3.5 rounded-xl text-base shadow-lg transition-all mt-2"
          >
            {saving ? 'Guardando datos...' : 'Guardar y continuar'}
          </button>

          <button
            type="button"
            onClick={() => router.push('/')}
            className="w-full text-center text-xs font-bold text-slate-500 hover:text-[#1a237e] py-2 transition-colors"
          >
            Completar más tarde y explorar el catálogo
          </button>
        </form>
      </div>
    </main>
  );
}