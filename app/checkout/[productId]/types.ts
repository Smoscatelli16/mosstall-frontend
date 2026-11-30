// app/checkout/[productId]/types.ts
export type PaymentGateway = 'MERCADO_PAGO' | 'BIND';

export type DeliveryType = 'PICKUP' | 'SHIPPING';

export type Coordinates = {
  latitude: number;
  longitude: number;
};

export type CheckoutData = {
  type: 'PRODUCT' | 'TRANSACTION';
  id: string;
  title: string;
  price: number;
  image?: string;
  sellerName: string;
  storeId?: string;
};

export type BindTransferData = {
  cbu?: string;
  alias?: string;
  amountToPay?: number | string;
  transactionId?: string;
  [key: string]: unknown;
};

// Formateador monetario estricto a 2 decimales (Task 56B.4)
export const formatARS = (amount: number): string =>
  new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);