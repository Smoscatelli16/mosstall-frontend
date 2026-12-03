// app/checkout/[productId]/types.ts
import type { CurrencyCode } from '../../../lib/currency';

export type PaymentGateway = 'MERCADO_PAGO' | 'BIND';

export type DeliveryType = 'PICKUP' | 'SHIPPING';

export const MAX_QUANTITY_PER_ORDER = 20;

export type Coordinates = {
  latitude: number;
  longitude: number;
};

export type CheckoutData = {
  type: 'PRODUCT' | 'TRANSACTION';
  id: string;
  title: string;
  price: number; // Precio unitario
  currency?: CurrencyCode;
  image?: string;
  sellerName: string;
  storeId?: string;
  isMpConnected?: boolean;
  maxQuantity?: number;
};

export type CheckoutBreakdown = {
  productPrice: number;         // P = unitPrice * quantity
  shippingCost: number;         // E
  sellerCommission: number;     // C_vendedor = round2(P * 0.05) — A cargo del vendedor
  buyerServiceTax: number;      // I_comprador = round2(C_vendedor * r_imp) — A cargo del comprador
  gatewayFinancialFee: number;  // F_mp — Solo si aplica recargo de pasarela
  buyerTotal: number;           // T_comprador = round2(P + E + I_comprador + F_mp)
  sellerNetPayout: number;      // L_vendedor = round2(P - C_vendedor)
  applicationFee: number;       // application_fee = round2(C_vendedor + I_comprador)
  taxRateApplied: number;
  gatewayRateApplied: number;
};

export type BindTransferData = {
  cbu?: string;
  alias?: string;
  amountToPay?: number | string;
  transactionId?: string;
  [key: string]: unknown;
};

export const round2 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

export const clampOrderQuantity = (rawQuantity: unknown, maxStock: number): number => {
  const maxAllowed = Math.max(1, Math.min(Math.floor(maxStock || 1), MAX_QUANTITY_PER_ORDER));
  const parsed = Number(rawQuantity);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.max(1, Math.min(Math.floor(parsed), maxAllowed));
};

export const calculateLocalBreakdown = (
  subtotalPrice: number,
  shippingCost: number,
  applyGatewaySurcharge: boolean
): CheckoutBreakdown => {
  const P = round2(Math.max(0, Number(subtotalPrice) || 0));
  const E = round2(Math.max(0, Number(shippingCost) || 0));

  const parsedTaxRate = Number(process.env.NEXT_PUBLIC_ESCROW_SERVICE_TAX_RATE);
  const taxRate = Number.isFinite(parsedTaxRate) && parsedTaxRate >= 0 ? parsedTaxRate : 0.21;

  const parsedGatewayRate = Number(process.env.NEXT_PUBLIC_MP_FINANCIAL_SURCHARGE_RATE);
  const gatewayRate =
    applyGatewaySurcharge && Number.isFinite(parsedGatewayRate) && parsedGatewayRate > 0
      ? parsedGatewayRate
      : 0;

  const sellerCommission = round2(P * 0.05);
  const buyerServiceTax = round2(sellerCommission * taxRate);
  const taxableBase = round2(P + E + buyerServiceTax);
  const gatewayFinancialFee = gatewayRate > 0 ? round2(taxableBase * gatewayRate) : 0;

  const buyerTotal = round2(P + E + buyerServiceTax + gatewayFinancialFee);
  const sellerNetPayout = round2(P - sellerCommission);
  const applicationFee = round2(sellerCommission + buyerServiceTax);

  return {
    productPrice: P,
    shippingCost: E,
    sellerCommission,
    buyerServiceTax,
    gatewayFinancialFee,
    buyerTotal,
    sellerNetPayout,
    applicationFee,
    taxRateApplied: taxRate,
    gatewayRateApplied: gatewayRate,
  };
};

export const formatARS = (amount: number): string =>
  new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);