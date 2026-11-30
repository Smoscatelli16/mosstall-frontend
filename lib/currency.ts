// lib/currency.ts
export type CurrencyCode = 'ARS' | 'USD';

export const normalizeCurrencyCode = (raw?: string | null): CurrencyCode =>
  raw && raw.toUpperCase() === 'USD' ? 'USD' : 'ARS';

export const getCurrencySymbol = (currency?: string | null): string =>
  normalizeCurrencyCode(currency) === 'USD' ? 'U$S' : '$';

/**
 * Formatea un input de precio en tiempo real (locale es-AR).
 * Ej: "1800000" -> "1.800.000", "1800000,50" -> "1.800.000,50"
 */
export const formatCurrencyInput = (rawValue: string): string => {
  if (!rawValue) return '';

  // Permitimos dígitos y una sola coma decimal
  const cleaned = rawValue.replace(/[^\d,]/g, '');
  if (!cleaned) return '';

  const firstCommaIndex = cleaned.indexOf(',');
  const hasComma = firstCommaIndex !== -1;

  const integerRaw = hasComma ? cleaned.slice(0, firstCommaIndex) : cleaned;
  const decimalRaw = hasComma
    ? cleaned.slice(firstCommaIndex + 1).replace(/,/g, '').slice(0, 2)
    : '';

  const normalizedInt = integerRaw.replace(/^0+(?=\d)/, '') || (hasComma ? '0' : '');
  const formattedInt = normalizedInt
    ? normalizedInt.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
    : '';

  return hasComma ? `${formattedInt},${decimalRaw}` : formattedInt;
};

/**
 * Convierte un texto formateado ("1.800.000,50") en número limpio (1800000.5) para la API.
 */
export const parseCurrencyInput = (formattedValue: string): number => {
  if (!formattedValue) return 0;
  const normalized = formattedValue.replace(/\./g, '').replace(',', '.').trim();
  const num = Number(normalized);
  return Number.isFinite(num) && num >= 0 ? num : 0;
};

/**
 * Convierte un número guardado en BD al formato inicial del input.
 */
export const numberToCurrencyInput = (value?: number | null): string => {
  if (value === undefined || value === null || !Number.isFinite(value) || value <= 0) return '';
  const hasDecimals = Math.round(value * 100) % 100 !== 0;
  return new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(value);
};

/**
 * Formateo estándar de catálogo, detalle y checkout:
 * ARS -> "$ 1.800.000" | USD -> "U$S 1.500"
 */
export const formatProductPrice = (
  price: number,
  currency?: string | null,
  options?: { forceDecimals?: boolean }
): string => {
  const safePrice = Number.isFinite(Number(price)) ? Number(price) : 0;
  const hasDecimals = options?.forceDecimals || Math.round(safePrice * 100) % 100 !== 0;
  const formattedNumber = new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(safePrice);

  return `${getCurrencySymbol(currency)} ${formattedNumber}`;
};