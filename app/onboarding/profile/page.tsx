// app/onboarding/profile/page.tsx
"use client";

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { API_BASE, authFetch, getAccessToken, saveSession } from '../../../lib/authSession';
import { reverseGeocodeCoordinates } from '../../../lib/reverseGeocode';
import { useToast } from '../../../components/ui/ToastProvider';

export default function OnboardingProfilePage() {
  const router = useRouter();
  const { toast } = useToast();
  const numberInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [gpsStatusLabel, setGpsStatusLabel] = useState('');
  const [numberHint, setNumberHint] = useState('');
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

  const [fieldErrors, setFieldErrors] = useState<{
    phone?: string;
    dni?: string;
    street?: string;
  }>({});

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
        toast.warning('No pudimos precargar tus datos actuales. Podés completarlos abajo.');
      } finally {
        setLoading(false);
      }
    };

    void loadCurrentData();
  }, [router, toast]);

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.replace(/\D/g, '');
    if (val.startsWith('0')) val = val.substring(1);
    if (val.startsWith('9') && val.length > 10) val = val.substring(1);
    if (val.startsWith('15')) val = val.substring(2);
    if (val.length <= 11) {
      setPhone(val);
      if (fieldErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: undefined }));
    }
  };

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      toast.error('Tu navegador no soporta geolocalización GPS.');
      return;
    }

    setLocating(true);
    setNumberHint('');
    setGpsStatusLabel('Detectando coordenadas GPS...');

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setLatitude(lat);
        setLongitude(lng);
        setGpsStatusLabel('Obteniendo tu dirección...');

        const resolved = await reverseGeocodeCoordinates(lat, lng);
        setLocating(false);
        setGpsStatusLabel('');

        if (resolved) {
          if (resolved.street) {
            setStreet(resolved.street);
            setFieldErrors((prev) => ({ ...prev, street: undefined }));
          }
          if (resolved.number) {
            setNumber(resolved.number);
          }
          if (resolved.city) setCity(resolved.city);
          if (resolved.province) setProvince(resolved.province);
          if (resolved.zipCode) setZipCode(resolved.zipCode);

          if (!resolved.hasHouseNumber) {
            setNumberHint('Completá la altura si corresponde (no viene en el mapa).');
            setTimeout(() => numberInputRef.current?.focus(), 100);
          }

          toast.success(
            resolved.street
              ? 'Dirección autocompletada desde tu ubicación. Podés ajustarla si hace falta.'
              : 'Ubicación GPS guardada. Completá el nombre de tu calle o barrio.'
          );
        } else {
          toast.info(
            'Coordenadas GPS guardadas, pero no pudimos resolver la calle automáticamente. Escribila abajo.'
          );
        }
      },
      () => {
        setLocating(false);
        setGpsStatusLabel('');
        toast.warning(
          'No pudimos acceder a tu ubicación GPS. Podés completar tu dirección manualmente.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const nextErrors: { phone?: string; dni?: string; street?: string } = {};
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10 || cleanPhone.length > 11) {
      nextErrors.phone = 'Ingresá un WhatsApp argentino válido (ej: 3764123456).';
    }

    const cleanDni = dni.replace(/\D/g, '');
    if (cleanDni.length < 7 || cleanDni.length > 8) {
      nextErrors.dni = 'El DNI debe tener entre 7 y 8 dígitos numéricos (sin puntos).';
    }

    if (!hasExistingAddress && !street.trim()) {
      nextErrors.street = 'Ingresá la calle o barrio de tu dirección principal.';
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast.warning('Revisá los campos marcados en rojo para continuar.');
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
        toast.error(data.error || 'No se pudieron guardar tus datos.');
        setSaving(false);
        return;
      }

      if (data.user) {
        saveSession({ user: { ...data.user, isProfileComplete: true } });
      }

      toast.success('¡Datos guardados! Ya podés operar en Mission Vende.');
      window.location.assign(nextPath || '/');
    } catch {
      toast.error('Error de conexión al guardar tu perfil.');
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

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Teléfono / WhatsApp */}
          <div>
            <label
              htmlFor="phone"
              className="mb-1.5 block text-xs font-bold text-slate-700 uppercase tracking-wider"
            >
              Teléfono / WhatsApp *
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
                placeholder="Ej: 3764123456 (sin 0 ni 15)"
                className={`w-full rounded-r-xl border bg-slate-50 p-3.5 text-slate-900 font-semibold outline-none transition-colors ${
                  fieldErrors.phone
                    ? 'border-[#d50000] focus:ring-2 focus:ring-red-200'
                    : 'border-slate-200 focus:border-[#1a237e] focus:ring-2 focus:ring-[#1a237e]/20'
                }`}
              />
            </div>
            {fieldErrors.phone && (
              <p className="mt-1 text-xs font-bold text-[#d50000]">{fieldErrors.phone}</p>
            )}
          </div>

          {/* DNI */}
          <div>
            <label
              htmlFor="dni"
              className="mb-1.5 block text-xs font-bold text-slate-700 uppercase tracking-wider"
            >
              DNI (Sin puntos) *
            </label>
            <input
              id="dni"
              type="text"
              inputMode="numeric"
              maxLength={8}
              value={dni}
              onChange={(e) => {
                setDni(e.target.value.replace(/\D/g, ''));
                if (fieldErrors.dni) setFieldErrors((prev) => ({ ...prev, dni: undefined }));
              }}
              placeholder="Ej: 40123456"
              className={`w-full rounded-xl border bg-slate-50 p-3.5 text-slate-900 font-semibold outline-none transition-colors ${
                fieldErrors.dni
                  ? 'border-[#d50000] focus:ring-2 focus:ring-red-200'
                  : 'border-slate-200 focus:border-[#1a237e] focus:ring-2 focus:ring-[#1a237e]/20'
              }`}
            />
            {fieldErrors.dni && (
              <p className="mt-1 text-xs font-bold text-[#d50000]">{fieldErrors.dni}</p>
            )}
          </div>

          {/* Dirección Principal */}
          <div className="pt-3 border-t border-slate-100 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black text-[#1a237e] uppercase tracking-wider">
                Dirección Principal *
              </span>
              <button
                type="button"
                onClick={handleCaptureGps}
                disabled={locating}
                className="text-xs font-bold text-[#1a237e] bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-60"
              >
                {locating
                  ? gpsStatusLabel || 'Obteniendo tu dirección...'
                  : latitude && longitude
                    ? '📍 Dirección GPS cargada ✓'
                    : '📍 Completar con mi GPS'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="onb-city" className="mb-1.5 block text-xs font-bold text-slate-600">
                  Ciudad / Localidad
                </label>
                <input
                  id="onb-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 font-semibold focus:border-[#1a237e] outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="onb-province"
                  className="mb-1.5 block text-xs font-bold text-slate-600"
                >
                  Provincia
                </label>
                <input
                  id="onb-province"
                  type="text"
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 font-semibold focus:border-[#1a237e] outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label
                  htmlFor="onb-street"
                  className="mb-1.5 block text-xs font-bold text-slate-600"
                >
                  Calle / Barrio *
                </label>
                <input
                  id="onb-street"
                  type="text"
                  value={street}
                  onChange={(e) => {
                    setStreet(e.target.value);
                    if (fieldErrors.street) {
                      setFieldErrors((prev) => ({ ...prev, street: undefined }));
                    }
                  }}
                  placeholder="Ej: Av. Uruguay"
                  className={`w-full rounded-xl border bg-slate-50 p-3 text-sm text-slate-900 font-semibold outline-none ${
                    fieldErrors.street
                      ? 'border-[#d50000] focus:ring-2 focus:ring-red-200'
                      : 'border-slate-200 focus:border-[#1a237e]'
                  }`}
                />
                {fieldErrors.street && (
                  <p className="mt-1 text-xs font-bold text-[#d50000]">{fieldErrors.street}</p>
                )}
              </div>
              <div>
                <label
                  htmlFor="onb-number"
                  className="mb-1.5 block text-xs font-bold text-slate-600"
                >
                  Altura
                </label>
                <input
                  id="onb-number"
                  ref={numberInputRef}
                  type="text"
                  value={number}
                  onChange={(e) => {
                    setNumber(e.target.value);
                    if (numberHint) setNumberHint('');
                  }}
                  placeholder="Ej: 2450"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 font-semibold focus:border-[#1a237e] outline-none"
                />
              </div>
            </div>

            {numberHint && (
              <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                {numberHint}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="onb-zip" className="mb-1.5 block text-xs font-bold text-slate-600">
                  Cód. Postal
                </label>
                <input
                  id="onb-zip"
                  type="text"
                  value={zipCode}
                  onChange={(e) => setZipCode(e.target.value)}
                  placeholder="Ej: 3300"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 font-semibold focus:border-[#1a237e] outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="onb-ref" className="mb-1.5 block text-xs font-bold text-slate-600">
                  Referencia (piso, depto, portón)
                </label>
                <input
                  id="onb-ref"
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="Ej: Casa rejas negras, timbre 2"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 font-semibold focus:border-[#1a237e] outline-none"
                />
              </div>
            </div>
          </div>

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