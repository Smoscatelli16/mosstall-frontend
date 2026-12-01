// lib/reverseGeocode.ts
export interface ReverseGeocodeAddress {
  street: string;
  number: string;
  city: string;
  province: string;
  zipCode: string;
  hasHouseNumber: boolean;
}

/**
 * Resuelve calle, altura, localidad, provincia y código postal a partir de coordenadas GPS
 * utilizando OpenStreetMap Nominatim en español.
 */
export const reverseGeocodeCoordinates = async (
  latitude: number,
  longitude: number
): Promise<ReverseGeocodeAddress | null> => {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      latitude
    )}&lon=${encodeURIComponent(longitude)}&accept-language=es&addressdetails=1`;

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });

    if (!res.ok) return null;

    const data = await res.json();
    const addr = data?.address;
    if (!addr || typeof addr !== 'object') return null;

    const street =
      addr.road ||
      addr.pedestrian ||
      addr.footway ||
      addr.residential ||
      addr.neighbourhood ||
      addr.suburb ||
      '';

    const number = addr.house_number ? String(addr.house_number).trim() : '';

    const city =
      addr.city ||
      addr.town ||
      addr.village ||
      addr.municipality ||
      addr.county ||
      'Posadas';

    const province = addr.state || 'Misiones';
    const zipCode = addr.postcode ? String(addr.postcode).trim() : '';

    return {
      street: String(street).trim(),
      number,
      city: String(city).trim(),
      province: String(province).trim(),
      zipCode,
      hasHouseNumber: Boolean(number),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
};