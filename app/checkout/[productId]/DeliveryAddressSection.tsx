// app/checkout/[productId]/DeliveryAddressSection.tsx
"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { Coordinates, DeliveryType, formatARS } from './types';
import { API_BASE, authFetch, getAccessToken } from '../../../lib/authSession';
import { reverseGeocodeCoordinates } from '../../../lib/reverseGeocode';
import { useToast } from '../../../components/ui/ToastProvider';

export type SavedAddress = {
  id: string;
  street: string;
  number: string | null;
  zipCode: string | null;
  city: string;
  province: string;
  reference: string | null;
  latitude: number | null;
  longitude: number | null;
};

interface DeliveryAddressSectionProps {
  storeId?: string;
  deliveryType: DeliveryType;
  onDeliveryTypeChange: (type: DeliveryType) => void;
  selectedAddressId: string | null;
  shippingCost: number;
  shippingDistanceKm: number | null;
  onQuoteReady: (payload: {
    addressId: string;
    addressLabel: string;
    coordinates: Coordinates;
    shippingCost: number;
    distanceKm: number | null;
  }) => void;
  onQuoteReset: () => void;
}

export default function DeliveryAddressSection({
  storeId,
  deliveryType,
  onDeliveryTypeChange,
  selectedAddressId,
  shippingCost,
  shippingDistanceKm,
  onQuoteReady,
  onQuoteReset,
}: DeliveryAddressSectionProps) {
  const { toast } = useToast();
  const numberInputRef = useRef<HTMLInputElement>(null);

  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [showNewForm, setShowNewForm] = useState(false);

  const [isCalculatingShipping, setIsCalculatingShipping] = useState(false);
  const [shippingError, setShippingError] = useState<string | null>(null);

  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [zipCode, setZipCode] = useState('');
  const [city, setCity] = useState('Posadas');
  const [province, setProvince] = useState('Misiones');
  const [reference, setReference] = useState('');
  const [formCoords, setFormCoords] = useState<Coordinates | null>(null);
  const [capturingGps, setCapturingGps] = useState(false);
  const [gpsStatusLabel, setGpsStatusLabel] = useState('');
  const [numberHint, setNumberHint] = useState('');
  const [savingAddress, setSavingAddress] = useState(false);

  const quoteForAddress = useCallback(
    async (addr: SavedAddress) => {
      if (!addr.latitude || !addr.longitude) {
        setShippingError('Este domicilio no tiene coordenadas GPS válidas.');
        onQuoteReset();
        return;
      }

      setIsCalculatingShipping(true);
      setShippingError(null);

      try {
        const res = await fetch(`${API_BASE}/shipping/calculate-cost`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            storeId,
            destinationAddressId: addr.id,
          }),
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'No se pudo cotizar el envío para este domicilio.');

        const label = `${addr.street} ${addr.number || ''}, ${addr.city}`.trim();
        onQuoteReady({
          addressId: addr.id,
          addressLabel: label,
          coordinates: { latitude: addr.latitude, longitude: addr.longitude },
          shippingCost: data.totalShippingCost,
          distanceKm: data.distanceKm ?? null,
        });
      } catch (err: any) {
        setShippingError(err.message);
        onQuoteReset();
      } finally {
        setIsCalculatingShipping(false);
      }
    },
    [storeId, onQuoteReady, onQuoteReset]
  );

  useEffect(() => {
    if (deliveryType !== 'SHIPPING') return;

    const token = getAccessToken();
    if (!token) return;

    let cancelled = false;

    const loadAddresses = async () => {
      setLoadingAddresses(true);
      try {
        const res = await authFetch(
          `${API_BASE}/user/addresses`,
          {},
          { redirectOnAuthFailure: false }
        );
        if (!res.ok || cancelled) return;

        const list: SavedAddress[] = await res.json();
        const validList = list.filter((a) => a.latitude && a.longitude);
        setAddresses(validList);

        if (validList.length === 0) {
          setShowNewForm(true);
        } else {
          setShowNewForm(false);
          const alreadySelected = validList.find((a) => a.id === selectedAddressId);
          const target = alreadySelected || validList[0];
          await quoteForAddress(target);
        }
      } catch {
        // Silencioso
      } finally {
        if (!cancelled) setLoadingAddresses(false);
      }
    };

    void loadAddresses();
    return () => {
      cancelled = true;
    };
  }, [deliveryType, selectedAddressId, quoteForAddress]);

  const handleSelectDeliveryMode = (mode: DeliveryType) => {
    onDeliveryTypeChange(mode);
    setShippingError(null);
    if (mode === 'PICKUP') {
      onQuoteReset();
    }
  };

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      toast.error('Tu navegador no soporta geolocalización GPS.');
      return;
    }

    setCapturingGps(true);
    setShippingError(null);
    setNumberHint('');
    setGpsStatusLabel('Detectando GPS...');

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const coords = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        };
        setFormCoords(coords);
        setGpsStatusLabel('Obteniendo dirección...');

        const resolved = await reverseGeocodeCoordinates(coords.latitude, coords.longitude);
        setCapturingGps(false);
        setGpsStatusLabel('');

        if (resolved) {
          if (resolved.street) setStreet(resolved.street);
          if (resolved.number) setNumber(resolved.number);
          if (resolved.city) setCity(resolved.city);
          if (resolved.province) setProvince(resolved.province);
          if (resolved.zipCode) setZipCode(resolved.zipCode);

          if (!resolved.hasHouseNumber) {
            setNumberHint('Completá la altura si corresponde (no viene en el mapa).');
            setTimeout(() => numberInputRef.current?.focus(), 100);
          }

          toast.success('Dirección autocompletada desde tu GPS. Podés editarla antes de guardar.');
        } else {
          toast.info('Ubicación GPS fijada. Completá el nombre de tu calle o barrio.');
        }
      },
      () => {
        setCapturingGps(false);
        setGpsStatusLabel('');
        toast.warning('No pudimos acceder a tu GPS. Habilitá el permiso de ubicación.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const resolveCoordinates = async (): Promise<Coordinates | null> => {
    if (formCoords) return formCoords;

    const query = `${street.trim()} ${number.trim()}, ${city.trim()}, ${province.trim()}, Argentina`;
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
        query
      )}`;
      const res = await fetch(url, {
        headers: { 'Accept-Language': 'es' },
      });
      if (!res.ok) return null;
      const results = await res.json();
      if (Array.isArray(results) && results.length > 0) {
        const lat = Number(results[0].lat);
        const lng = Number(results[0].lon);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          return { latitude: lat, longitude: lng };
        }
      }
    } catch {
      // Fallback
    }
    return null;
  };

  const handleSaveNewAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!street.trim()) {
      setShippingError('Ingresá la calle o barrio de entrega.');
      return;
    }

    if (!getAccessToken()) {
      toast.error('Iniciá sesión para guardar tu domicilio.');
      return;
    }

    setSavingAddress(true);
    setShippingError(null);

    try {
      const resolvedCoords = await resolveCoordinates();
      if (!resolvedCoords) {
        setShippingError(
          'No pudimos ubicar esa calle automáticamente. Tocá "📍 Usar mi ubicación GPS" para fijar el punto exacto.'
        );
        setSavingAddress(false);
        return;
      }

      const res = await authFetch(`${API_BASE}/user/addresses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          street: street.trim(),
          number: number.trim() || undefined,
          zipCode: zipCode.trim() || undefined,
          city: city.trim() || 'Posadas',
          province: province.trim() || 'Misiones',
          reference: reference.trim() || undefined,
          latitude: resolvedCoords.latitude,
          longitude: resolvedCoords.longitude,
        }),
      });

      const saved = await res.json();
      if (!res.ok) throw new Error(saved.error || 'No se pudo guardar el domicilio.');

      setAddresses((prev) => [saved, ...prev]);
      setShowNewForm(false);
      setStreet('');
      setNumber('');
      setZipCode('');
      setReference('');
      setFormCoords(null);
      setNumberHint('');
      toast.success('Domicilio guardado y cotizado.');

      await quoteForAddress(saved);
    } catch (err: any) {
      setShippingError(err.message);
    } finally {
      setSavingAddress(false);
    }
  };

  return (
    <div className="bg-white p-4 md:p-5 rounded-2xl border border-slate-200 shadow-sm">
      <h2 className="text-base font-black text-slate-900 border-b border-slate-100 pb-2.5 mb-3.5">
        ¿Cómo querés recibir tu compra?
      </h2>

      <div className="grid grid-cols-2 gap-3">
        <div
          onClick={() => handleSelectDeliveryMode('SHIPPING')}
          className={`p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
            deliveryType === 'SHIPPING'
              ? 'border-[#1a237e] bg-[#1a237e]/5'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-xl">🛵</span>
            <div
              className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                deliveryType === 'SHIPPING' ? 'border-[#1a237e]' : 'border-slate-300'
              }`}
            >
              {deliveryType === 'SHIPPING' && (
                <div className="w-2 h-2 bg-[#1a237e] rounded-full" />
              )}
            </div>
          </div>
          <h3 className="font-bold text-slate-900 text-xs sm:text-sm">Enviar a domicilio</h3>
          <p className="text-[11px] text-slate-500 mt-0.5">Cadetería Neo Mandados</p>
        </div>

        <div
          onClick={() => handleSelectDeliveryMode('PICKUP')}
          className={`p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
            deliveryType === 'PICKUP'
              ? 'border-[#1a237e] bg-[#1a237e]/5'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-xl">🏪</span>
            <div
              className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                deliveryType === 'PICKUP' ? 'border-[#1a237e]' : 'border-slate-300'
              }`}
            >
              {deliveryType === 'PICKUP' && <div className="w-2 h-2 bg-[#1a237e] rounded-full" />}
            </div>
          </div>
          <h3 className="font-bold text-slate-900 text-xs sm:text-sm">Retirar en local</h3>
          <p className="text-[11px] text-emerald-700 font-bold mt-0.5">Gratis</p>
        </div>
      </div>

      {deliveryType === 'PICKUP' && (
        <div className="mt-3.5 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-600 flex items-center gap-2.5">
          <span className="text-base">📍</span>
          <span>
            Coordinás el retiro directo con el comercio una vez acreditado tu pago en custodia.
          </span>
        </div>
      )}

      {deliveryType === 'SHIPPING' && (
        <div className="mt-4 space-y-3 animate-in fade-in duration-200">
          {loadingAddresses ? (
            <div className="py-4 text-center text-xs font-bold text-[#1a237e] animate-pulse">
              Cargando tus domicilios guardados...
            </div>
          ) : (
            <>
              {addresses.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-black text-slate-700 uppercase tracking-wider">
                      Tus domicilios
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setShowNewForm((prev) => !prev);
                        setShippingError(null);
                      }}
                      className="text-xs font-bold text-[#1a237e] hover:underline"
                    >
                      {showNewForm ? 'Cancelar nuevo domicilio' : '+ Agregar otro domicilio'}
                    </button>
                  </div>

                  <div className="space-y-2">
                    {addresses.map((addr) => {
                      const isSelected = addr.id === selectedAddressId;
                      return (
                        <div
                          key={addr.id}
                          onClick={() => void quoteForAddress(addr)}
                          className={`p-3.5 rounded-xl border-2 cursor-pointer transition-all flex items-start justify-between gap-3 ${
                            isSelected
                              ? 'border-[#1a237e] bg-[#1a237e]/5'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div
                              className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                isSelected ? 'border-[#1a237e]' : 'border-slate-300'
                              }`}
                            >
                              {isSelected && (
                                <div className="w-2 h-2 bg-[#1a237e] rounded-full" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 text-sm truncate">
                                {addr.street} {addr.number || ''}
                              </p>
                              <p className="text-xs text-slate-500">
                                {addr.city}, {addr.province}
                                {addr.reference ? ` · ${addr.reference}` : ''}
                              </p>
                            </div>
                          </div>

                          {isSelected && shippingCost > 0 && !isCalculatingShipping && (
                            <div className="text-right shrink-0">
                              <span className="text-sm font-black text-[#1a237e]">
                                ${formatARS(shippingCost)}
                              </span>
                              {shippingDistanceKm !== null && (
                                <p className="text-[10px] text-slate-400 font-semibold">
                                  ~{shippingDistanceKm} km
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {showNewForm && (
                <form
                  onSubmit={(e) => void handleSaveNewAddress(e)}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                      Nuevo domicilio de entrega
                    </h3>
                    <button
                      type="button"
                      onClick={handleCaptureGps}
                      disabled={capturingGps}
                      className={`text-[11px] font-black px-3 py-1.5 rounded-lg transition-colors ${
                        formCoords
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : 'bg-[#1a237e] hover:bg-[#121858] text-white'
                      }`}
                    >
                      {capturingGps
                        ? gpsStatusLabel || 'Obteniendo dirección...'
                        : formCoords
                          ? '📍 Dirección GPS cargada ✓'
                          : '📍 Usar mi ubicación GPS'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                        Calle o Barrio *
                      </label>
                      <input
                        type="text"
                        required
                        value={street}
                        onChange={(e) => setStreet(e.target.value)}
                        placeholder="Ej. Av. Uruguay / Itaembé Guazú"
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#1a237e]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                        Altura / Casa
                      </label>
                      <input
                        ref={numberInputRef}
                        type="text"
                        value={number}
                        onChange={(e) => {
                          setNumber(e.target.value);
                          if (numberHint) setNumberHint('');
                        }}
                        placeholder="Ej. 2450"
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#1a237e]"
                      />
                    </div>
                  </div>

                  {numberHint && (
                    <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                      {numberHint}
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                        Localidad
                      </label>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#1a237e]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                        Provincia
                      </label>
                      <input
                        type="text"
                        value={province}
                        onChange={(e) => setProvince(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#1a237e]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                        Cód. Postal
                      </label>
                      <input
                        type="text"
                        value={zipCode}
                        onChange={(e) => setZipCode(e.target.value)}
                        placeholder="Ej. 3300"
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#1a237e]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                      Depto / Referencia
                    </label>
                    <input
                      type="text"
                      value={reference}
                      onChange={(e) => setReference(e.target.value)}
                      placeholder="Ej. Portón negro, timbre 2"
                      className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#1a237e]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingAddress}
                    className="w-full bg-[#1a237e] hover:bg-[#121858] disabled:bg-slate-300 text-white font-black py-2.5 rounded-xl text-xs transition-colors"
                  >
                    {savingAddress
                      ? 'Guardando y cotizando envío...'
                      : 'Guardar y usar este domicilio'}
                  </button>
                </form>
              )}

              {isCalculatingShipping && (
                <div className="flex items-center gap-2 text-[#1a237e] text-xs font-bold px-1">
                  <div className="w-3.5 h-3.5 border-2 border-[#1a237e] border-t-transparent rounded-full animate-spin" />
                  Cotizando envío con Neo Mandados...
                </div>
              )}

              {shippingError && (
                <p className="text-[#d50000] text-xs font-bold px-1">{shippingError}</p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}