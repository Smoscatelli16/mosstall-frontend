// lib/reverseGeocode.ts
import { API_BASE } from './authSession';

export interface ReverseGeocodeAddress {
  street: string;
  number: string;
  city: string;
  province: string;
  zipCode: string;
  hasHouseNumber: boolean;
}

/**
 * TASK 67.2: Resuelve calle, altura, localidad, provincia y código postal a través del
 * proxy backend (/api/geo/reverse) con caché TTL y rate limiting, sin exponer el cliente a Nominatim.
 */
export const reverseGeocodeCoordinates = async (
  latitude: number,
  longitude: number
): Promise<ReverseGeocodeAddress | null> => {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 7000);

  try {
    const url = `${API_BASE}/geo/reverse?lat=${encodeURIComponent(
      latitude
    )}&lon=${encodeURIComponent(longitude)}`;

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });

    if (!res.ok) return null;

    const data = await res.json();
    if (!data || typeof data !== 'object') return null;

    const street = typeof data.street === 'string' ? data.street.trim() : '';
    const number = typeof data.number === 'string' ? data.number.trim() : '';
    const city = typeof data.city === 'string' && data.city.trim() ? data.city.trim() : 'Posadas';
    const province =
      typeof data.province === 'string' && data.province.trim()
        ? data.province.trim()
        : 'Misiones';
    const zipCode = typeof data.zipCode === 'string' ? data.zipCode.trim() : '';

    return {
      street,
      number,
      city,
      province,
      zipCode,
      hasHouseNumber: Boolean(number),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
};